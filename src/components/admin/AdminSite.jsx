import { useCallback, useEffect, useRef, useState } from "react";
import { gql, mut, subirArquivo, LOJA_ADMIN } from "../../lib/admin";

// SITE — banners, imagens, textos e depoimentos do site.
//
// Fica tudo na Shopify como metaobjects ("Site G-Nation" e "Depoimento
// G-Nation"), então dá pra editar aqui ou em Conteúdo → Metaobjetos na
// Shopify — os dois mexem na mesma coisa. Campo vazio = o site usa o
// original do layout.
const GRUPOS = [
  {
    titulo: "Topo e hero",
    campos: [
      ["aviso_topo", "Aviso no topo (opcional)", "texto"],
      ["hero_video_url", "Vídeo do hero (URL .mp4 — vazio = vídeo original)", "url"],
      ["hero_poster", "Imagem de capa do vídeo", "imagem"],
      ["hero_peca_1", "Peça do 1º capítulo do hero", "produto"],
      ["hero_peca_2", "Peça do 2º capítulo do hero", "produto"],
    ],
  },
  {
    titulo: "Banners e imagens da home",
    campos: [
      ["cortina_esquerda", "Cortina — fotos da esquerda (alternam)", "imagens"],
      ["cortina_direita", "Cortina — fotos da direita (alternam)", "imagens"],
      ["banner_1", "Banner duplo — foto 1", "imagem"],
      ["banner_2", "Banner duplo — foto 2", "imagem"],
      ["banner_link", "Banner duplo — leva para (ex.: /colecao/correntes)", "texto"],
      ["fita_itens", "Fita que corre — uma palavra por linha", "lista"],
    ],
  },
  {
    titulo: "Informações",
    campos: [
      ["frete_titulo", "Página de produto — título do frete", "texto"],
      ["frete_texto", "Página de produto — texto do frete", "texto"],
      ["sobre_marca", "Rodapé — texto sobre a marca", "texto-longo"],
      ["email_contato", "E-mail de contato", "texto"],
      ["horario", "Horário de atendimento", "texto"],
      ["whatsapp", "WhatsApp (com DDI e DDD, ex.: 5532988887777)", "texto"],
      ["instagram_url", "Instagram (URL)", "url"],
      ["tiktok_url", "TikTok (URL)", "url"],
    ],
  },
  {
    titulo: "Música",
    campos: [
      ["musica_ativa", "Tocar música no site", "booleano"],
      ["musica_url", "Música (URL .mp3 — vazio = trilha original)", "url"],
    ],
  },
];

const Q = `
{
  site: metaobjectByHandle(handle: { type: "gnation_site", handle: "principal" }) {
    id
    fields {
      key value
      reference {
        ... on MediaImage { id image { url(transform: { maxWidth: 400 }) } }
        ... on Product { id title }
      }
      references(first: 12) { nodes { ... on MediaImage { id image { url(transform: { maxWidth: 400 }) } } } }
    }
  }
  definicao: metaobjectDefinitionByType(type: "gnation_site") { id }
  depoimentos: metaobjects(type: "gnation_depoimento", first: 50) {
    nodes { id capabilities { publishable { status } } fields { key value } }
  }
  produtos: products(first: 100, sortKey: TITLE) { nodes { id title status } }
}`;

export default function AdminSite() {
  const [d, setD] = useState(null);
  const [valores, setValores] = useState({});
  const [previas, setPrevias] = useState({});
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const r = await gql(Q);
      setD(r);
      const v = {};
      const pv = {};
      for (const f of r.site?.fields || []) {
        v[f.key] = f.value ?? "";
        if (f.reference?.image) pv[f.key] = [{ id: f.reference.id, url: f.reference.image.url }];
        if (f.references) pv[f.key] = f.references.nodes.filter((n) => n.image).map((n) => ({ id: n.id, url: n.image.url }));
      }
      setValores(v);
      setPrevias(pv);
    } catch (e) {
      setErro(e.message);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function salvar() {
    setErro("");
    setOk("");
    setOcupado(true);
    try {
      const fields = GRUPOS.flatMap((g) => g.campos).map(([k, , tipo]) => {
        let val = valores[k] ?? "";
        if (tipo === "lista") {
          const arr = Array.isArray(val) ? val : String(val).startsWith("[") ? JSON.parse(val) : String(val).split("\n");
          val = JSON.stringify(arr.map((s) => s.trim()).filter(Boolean));
          if (val === "[]") val = "";
        }
        if (tipo === "imagens") val = (previas[k] || []).length ? JSON.stringify(previas[k].map((p) => p.id)) : "";
        if (tipo === "imagem") val = previas[k]?.[0]?.id || "";
        if (tipo === "booleano") val = val === "false" || val === false ? "false" : "true";
        return { key: k, value: String(val) };
      });
      await mut(
        `mutation($h: MetaobjectHandleInput!, $m: MetaobjectUpsertInput!) {
          metaobjectUpsert(handle: $h, metaobject: $m) { metaobject { id } userErrors { field message } }
        }`,
        { h: { type: "gnation_site", handle: "principal" }, m: { fields: [{ key: "nome", value: "Site principal" }, ...fields] } },
        "metaobjectUpsert"
      );
      setOk("Site atualizado — recarregue o site pra ver.");
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  }

  if (d && !d.definicao) {
    return (
      <div className="adm__pagina">
        <header className="adm__cabeca">
          <h1 className="adm__titulo">Site</h1>
        </header>
        <p className="adm__alerta">
          O conteúdo do site ainda não foi preparado na Shopify. Rode <code>node --env-file=.env.local scripts/shopify-setup.mjs</code>{" "}
          uma vez.
        </p>
      </div>
    );
  }

  return (
    <div className="adm__pagina">
      <header className="adm__cabeca adm__cabeca--linha">
        <div>
          <p className="adm__ola">Banners, imagens e textos</p>
          <h1 className="adm__titulo">Site</h1>
        </div>
        <div className="adm__acoes">
          <a className="adm__btn-fino" href="/" target="_blank" rel="noreferrer">
            Ver site ↗
          </a>
          <button type="button" className="adm__btn" onClick={salvar} disabled={ocupado || !d}>
            {ocupado ? "Salvando…" : "Salvar site"}
          </button>
        </div>
      </header>

      {erro && <p className="adm__erro">{erro}</p>}
      {ok && <p className="adm__ok">{ok}</p>}
      {!d && !erro && <p className="adm__vazio-txt">Carregando…</p>}

      {d &&
        GRUPOS.map((g) => (
          <section className="adm__painel" key={g.titulo}>
            <h2 className="adm__bloco-titulo">{g.titulo}</h2>
            <div className="adm__form-grid">
              {g.campos.map(([k, rotulo, tipo]) => (
                <Campo
                  key={k}
                  rotulo={rotulo}
                  tipo={tipo}
                  valor={valores[k] ?? ""}
                  previas={previas[k] || []}
                  produtos={d.produtos.nodes}
                  mudar={(v) => setValores((x) => ({ ...x, [k]: v }))}
                  mudarPrevias={(p) => setPrevias((x) => ({ ...x, [k]: p }))}
                  setErro={setErro}
                />
              ))}
            </div>
          </section>
        ))}

      {d && <Depoimentos lista={d.depoimentos.nodes} recarregar={carregar} />}

      <p className="adm__cel-fraca">
        Também editável em{" "}
        <a href={`${LOJA_ADMIN}/content/metaobjects`} target="_blank" rel="noreferrer">
          Shopify → Conteúdo → Metaobjetos ↗
        </a>
      </p>
    </div>
  );
}

function Campo({ rotulo, tipo, valor, previas, produtos, mudar, mudarPrevias, setErro }) {
  const input = useRef(null);
  const [subindo, setSubindo] = useState(false);

  async function enviar(e) {
    const arquivos = [...(e.target.files || [])];
    e.target.value = "";
    if (!arquivos.length) return;
    setSubindo(true);
    try {
      const novos = [];
      for (const a of arquivos) novos.push(await subirArquivo(a));
      mudarPrevias(tipo === "imagem" ? novos.slice(0, 1) : [...previas, ...novos]);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSubindo(false);
    }
  }

  if (tipo === "imagem" || tipo === "imagens") {
    return (
      <div className="adm__campo adm__campo--todo">
        <span>{rotulo}</span>
        <div className="adm__galeria">
          {previas.map((p, i) => (
            <figure key={p.id + i}>
              {p.url ? <img src={p.url} alt="" /> : <span className="adm__foto-vazia" />}
              <figcaption>
                <button type="button" onClick={() => mudarPrevias(previas.filter((_, j) => j !== i))}>
                  Remover
                </button>
              </figcaption>
            </figure>
          ))}
          {(tipo === "imagens" || previas.length === 0) && (
            <button type="button" className="adm__galeria-add" onClick={() => input.current?.click()} disabled={subindo}>
              {subindo ? "Enviando…" : previas.length ? "+ Foto" : "+ Enviar foto"}
            </button>
          )}
          {tipo === "imagem" && previas.length > 0 && (
            <button type="button" className="adm__galeria-add" onClick={() => input.current?.click()} disabled={subindo}>
              {subindo ? "Enviando…" : "Trocar"}
            </button>
          )}
          <input ref={input} type="file" accept="image/*" multiple={tipo === "imagens"} hidden onChange={enviar} />
        </div>
        {previas.length === 0 && <small className="adm__cel-fraca">Vazio — o site usa a imagem original.</small>}
      </div>
    );
  }

  if (tipo === "produto") {
    return (
      <label className="adm__campo">
        <span>{rotulo}</span>
        <select value={valor} onChange={(e) => mudar(e.target.value)}>
          <option value="">Automático (primeira em destaque)</option>
          {produtos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
              {p.status !== "ACTIVE" ? " (não está à venda)" : ""}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (tipo === "booleano") {
    return (
      <label className="adm__check">
        <input type="checkbox" checked={valor !== "false"} onChange={(e) => mudar(e.target.checked ? "true" : "false")} />
        {rotulo}
      </label>
    );
  }

  if (tipo === "lista") {
    const texto = String(valor).startsWith("[") ? JSON.parse(valor).join("\n") : valor;
    return (
      <label className="adm__campo">
        <span>{rotulo}</span>
        <textarea rows={6} value={texto} onChange={(e) => mudar(e.target.value)} />
      </label>
    );
  }

  return (
    <label className={`adm__campo${tipo === "texto-longo" ? " adm__campo--todo" : ""}`}>
      <span>{rotulo}</span>
      {tipo === "texto-longo" ? (
        <textarea rows={3} value={valor} onChange={(e) => mudar(e.target.value)} />
      ) : (
        <input type={tipo === "url" ? "url" : "text"} value={valor} onChange={(e) => mudar(e.target.value)} />
      )}
    </label>
  );
}

function Depoimentos({ lista, recarregar }) {
  const [form, setForm] = useState(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const campos = (n) => Object.fromEntries(n.fields.map((f) => [f.key, f.value]));

  async function salvar(e) {
    e.preventDefault();
    if (!form.nome?.trim() || !form.texto?.trim()) return setErro("Nome e depoimento são obrigatórios.");
    setErro("");
    setOcupado(true);
    try {
      const fields = [
        { key: "nome", value: form.nome.trim() },
        { key: "origem", value: form.origem || "" },
        { key: "texto", value: form.texto.trim() },
        { key: "nota", value: String(form.nota || 5) },
        { key: "ordem", value: String(form.ordem || 0) },
      ];
      const capabilities = { publishable: { status: form.publicado ? "ACTIVE" : "DRAFT" } };
      if (form.id) {
        await mut(
          `mutation($id: ID!, $m: MetaobjectUpdateInput!) { metaobjectUpdate(id: $id, metaobject: $m) { metaobject { id } userErrors { message } } }`,
          { id: form.id, m: { fields, capabilities } },
          "metaobjectUpdate"
        );
      } else {
        await mut(
          `mutation($m: MetaobjectCreateInput!) { metaobjectCreate(metaobject: $m) { metaobject { id } userErrors { message } } }`,
          { m: { type: "gnation_depoimento", fields, capabilities } },
          "metaobjectCreate"
        );
      }
      setForm(null);
      await recarregar();
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  async function apagar(n) {
    if (!window.confirm(`Apagar o depoimento de ${campos(n).nome}?`)) return;
    setOcupado(true);
    try {
      await mut(`mutation($id: ID!) { metaobjectDelete(id: $id) { deletedId userErrors { message } } }`, { id: n.id }, "metaobjectDelete");
      await recarregar();
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  const m = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  return (
    <section className="adm__painel">
      <div className="adm__bloco-topo">
        <h2 className="adm__bloco-titulo">Depoimentos</h2>
        <button type="button" className="adm__btn-fino" onClick={() => setForm({ nota: 5, publicado: true })}>
          + Depoimento
        </button>
      </div>
      <p className="adm__cel-fraca">Só depoimento real e publicado aparece na home. Sem nenhum publicado, a seção some.</p>
      {erro && <p className="adm__erro">{erro}</p>}

      {form && (
        <form className="adm__form" onSubmit={salvar}>
          <div className="adm__form-grid">
            <label className="adm__campo">
              <span>Nome</span>
              <input value={form.nome || ""} onChange={m("nome")} />
            </label>
            <label className="adm__campo">
              <span>Cidade / origem</span>
              <input value={form.origem || ""} onChange={m("origem")} />
            </label>
            <label className="adm__campo adm__campo--todo">
              <span>Depoimento</span>
              <textarea rows={3} value={form.texto || ""} onChange={m("texto")} />
            </label>
            <label className="adm__campo">
              <span>Nota (1–5)</span>
              <input type="number" min="1" max="5" value={form.nota} onChange={m("nota")} />
            </label>
            <label className="adm__campo">
              <span>Ordem</span>
              <input type="number" value={form.ordem || 0} onChange={m("ordem")} />
            </label>
            <label className="adm__check">
              <input type="checkbox" checked={!!form.publicado} onChange={m("publicado")} />
              Publicado
            </label>
          </div>
          <div className="adm__acoes">
            <button className="adm__btn" disabled={ocupado}>
              Salvar depoimento
            </button>
            <button type="button" className="adm__btn-fino" onClick={() => setForm(null)}>
              Fechar
            </button>
          </div>
        </form>
      )}

      <ul className="adm__depos">
        {lista.map((n) => {
          const c = campos(n);
          const pub = n.capabilities?.publishable?.status === "ACTIVE";
          return (
            <li key={n.id}>
              <div>
                <strong>
                  {c.nome} {c.origem && <span className="adm__cel-fraca">— {c.origem}</span>}
                </strong>
                <p>{c.texto}</p>
                <span className="adm__cel-fraca">
                  {"★".repeat(Number(c.nota) || 5)} · {pub ? "publicado" : "rascunho"}
                </span>
              </div>
              <div className="adm__acoes">
                <button
                  type="button"
                  className="adm__btn-fino"
                  onClick={() => setForm({ id: n.id, ...c, publicado: pub })}
                >
                  Editar
                </button>
                <button type="button" className="adm__btn-fino adm__btn-perigo" onClick={() => apagar(n)} disabled={ocupado}>
                  Apagar
                </button>
              </div>
            </li>
          );
        })}
        {lista.length === 0 && <li className="adm__cel-fraca">Nenhum depoimento ainda.</li>}
      </ul>
    </section>
  );
}
