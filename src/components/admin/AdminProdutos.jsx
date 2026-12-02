import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { gql, mut, brl, idNum, subirImagem, LOJA_ADMIN } from "../../lib/admin";
import { StatusBadge } from "./StatusBadge";
import RoloScroll from "../RoloScroll";

// PRODUTOS — o catálogo da Shopify. Tudo que se edita aqui é gravado na
// Shopify e vai pro site (que lê da Shopify) na próxima visita.
//
// Vitrine do site: tag "destaque" = faixa de lançamentos da home;
// tag "confira" = "Confira também". Só produto ATIVO aparece no site.
const STATUS_PROD = {
  ACTIVE: { rotulo: "À venda", tom: "ok" },
  DRAFT: { rotulo: "Rascunho", tom: "espera" },
  ARCHIVED: { rotulo: "Arquivado", tom: "ruim" },
};

const FILTROS = [
  { id: "todos", rotulo: "Todos", q: "" },
  { id: "ativos", rotulo: "À venda", q: "status:active" },
  { id: "rascunho", rotulo: "Rascunho", q: "status:draft" },
  { id: "arquivados", rotulo: "Arquivados", q: "status:archived" },
];

export default function AdminProdutos() {
  const { id } = useParams();
  if (id) return <EditorProduto key={id} id={id} />;
  return <ListaProdutos />;
}

const Q_LISTA = `
query Produtos($q: String) {
  products(first: 100, query: $q, sortKey: CREATED_AT) {
    nodes {
      id title handle status productType totalInventory tags tracksInventory
      featuredMedia { preview { image { url(transform: { maxWidth: 120 }) } } }
      variantsCount { count }
      priceRangeV2 { minVariantPrice { amount } maxVariantPrice { amount } }
    }
  }
}`;

function ListaProdutos() {
  const [filtro, setFiltro] = useState("todos");
  const [busca, setBusca] = useState("");
  const [lista, setLista] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [sel, setSel] = useState(new Set());
  const [ocupado, setOcupado] = useState(false);
  const [criando, setCriando] = useState(false);
  const navigate = useNavigate();

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const q = [FILTROS.find((f) => f.id === filtro).q, busca.trim()].filter(Boolean).join(" AND ") || null;
      const d = await gql(Q_LISTA, { q });
      setLista(d.products.nodes);
      setSel(new Set());
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }, [filtro, busca]);

  useEffect(() => {
    const t = setTimeout(carregar, busca ? 350 : 0);
    return () => clearTimeout(t);
  }, [carregar, busca]);

  async function mudarStatusEmMassa(status) {
    setOcupado(true);
    setErro("");
    setOk("");
    try {
      for (const pid of sel) {
        await mut(
          `mutation($p: ProductUpdateInput!) { productUpdate(product: $p) { product { id } userErrors { message } } }`,
          { p: { id: pid, status } },
          "productUpdate"
        );
      }
      setOk(`${sel.size} produto(s) → ${STATUS_PROD[status].rotulo}.`);
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  }

  async function criar(e) {
    e.preventDefault();
    const titulo = new FormData(e.target).get("titulo")?.trim();
    if (!titulo) return;
    setOcupado(true);
    setErro("");
    try {
      const r = await mut(
        `mutation($p: ProductCreateInput!) { productCreate(product: $p) { product { id } userErrors { message } } }`,
        {
          p: {
            title: titulo,
            status: "DRAFT",
            vendor: "G-Nation",
            productOptions: [{ name: "Cor", values: [{ name: "Prata" }] }],
          },
        },
        "productCreate"
      );
      await publicarEmTodosCanais(r.product.id);
      navigate(`/admin/produtos/${idNum(r.product.id)}`);
    } catch (err) {
      setErro(err.message);
      setOcupado(false);
    }
  }

  const todosMarcados = lista.length > 0 && sel.size === lista.length;

  return (
    <div className="adm__pagina">
      <header className="adm__cabeca adm__cabeca--linha">
        <div>
          <p className="adm__ola">Catálogo da Shopify</p>
          <h1 className="adm__titulo">Produtos</h1>
        </div>
        <button type="button" className="adm__btn" onClick={() => setCriando((c) => !c)}>
          + Novo produto
        </button>
      </header>

      {criando && (
        <form className="adm__inline-form" onSubmit={criar}>
          <input name="titulo" placeholder="Nome da peça" autoFocus />
          <button className="adm__btn" disabled={ocupado}>
            Criar e editar
          </button>
        </form>
      )}

      <div className="adm__ferramentas">
        <div className="adm__filtros">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`adm__filtro${filtro === f.id ? " is-ativo" : ""}`}
              onClick={() => setFiltro(f.id)}
            >
              {f.rotulo}
            </button>
          ))}
        </div>
        <input
          className="adm__busca"
          type="search"
          placeholder="Buscar produto ou SKU"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {sel.size > 0 && (
        <div className="adm__massa">
          <span>{sel.size} selecionado(s)</span>
          <button type="button" className="adm__btn-fino" disabled={ocupado} onClick={() => mudarStatusEmMassa("ACTIVE")}>
            Pôr à venda
          </button>
          <button type="button" className="adm__btn-fino" disabled={ocupado} onClick={() => mudarStatusEmMassa("DRAFT")}>
            Rascunho
          </button>
          <button type="button" className="adm__btn-fino" disabled={ocupado} onClick={() => mudarStatusEmMassa("ARCHIVED")}>
            Arquivar
          </button>
        </div>
      )}

      {erro && <p className="adm__erro">{erro}</p>}
      {ok && <p className="adm__ok">{ok}</p>}

      {carregando && lista.length === 0 ? (
        <p className="adm__vazio-txt">Carregando produtos…</p>
      ) : lista.length === 0 ? (
        <p className="adm__vazio-txt">Nenhum produto aqui.</p>
      ) : (
        <RoloScroll className="adm__tabela-rolo">
          <table className="adm__tabela">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={todosMarcados}
                    onChange={() => setSel(todosMarcados ? new Set() : new Set(lista.map((p) => p.id)))}
                    aria-label="Selecionar todos"
                  />
                </th>
                <th>Produto</th>
                <th>Tipo</th>
                <th className="adm__col-num">Preço</th>
                <th className="adm__col-num">Estoque</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => {
                const min = Number(p.priceRangeV2.minVariantPrice.amount);
                const max = Number(p.priceRangeV2.maxVariantPrice.amount);
                return (
                  <tr key={p.id} className="adm__linha">
                    <td>
                      <input
                        type="checkbox"
                        checked={sel.has(p.id)}
                        onChange={() =>
                          setSel((s) => {
                            const n = new Set(s);
                            if (n.has(p.id)) n.delete(p.id);
                            else n.add(p.id);
                            return n;
                          })
                        }
                        aria-label={`Selecionar ${p.title}`}
                      />
                    </td>
                    <td>
                      <Link className="adm__prod" to={`/admin/produtos/${idNum(p.id)}`}>
                        {p.featuredMedia?.preview?.image?.url ? (
                          <img src={p.featuredMedia.preview.image.url} alt="" />
                        ) : (
                          <span className="adm__foto-vazia" />
                        )}
                        <span>
                          <strong>{p.title}</strong>
                          <span className="adm__cel-sub">
                            {p.variantsCount.count} variante(s)
                            {p.tags.includes("destaque") ? " · destaque" : ""}
                            {p.tags.includes("confira") ? " · confira" : ""}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="adm__cel-fraca">{p.productType || "—"}</td>
                    <td className="adm__col-num">{min === max ? brl(min) : `${brl(min)} – ${brl(max)}`}</td>
                    <td className={`adm__col-num${p.tracksInventory && p.totalInventory <= 0 ? " adm__estoque--zero" : ""}`}>
                      {p.tracksInventory ? p.totalInventory : "∞"}
                    </td>
                    <td>
                      <StatusBadge mapa={STATUS_PROD} valor={p.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </RoloScroll>
      )}
    </div>
  );
}

async function publicarEmTodosCanais(produtoId) {
  const d = await gql(`{ publications(first: 20) { nodes { id name } } }`);
  const pubs = d.publications.nodes.filter((p) => p.name !== "Point of Sale");
  await mut(
    `mutation($id: ID!, $in: [PublicationInput!]!) { publishablePublish(id: $id, input: $in) { userErrors { message } } }`,
    { id: produtoId, in: pubs.map((p) => ({ publicationId: p.id })) },
    "publishablePublish"
  );
}

// ------------------------------------------------------------------ editor

const Q_PRODUTO = `
query Produto($id: ID!) {
  product(id: $id) {
    id title handle status productType tags descriptionHtml vendor onlineStoreUrl
    options { id name values }
    media(first: 30) { nodes { id alt preview { image { url(transform: { maxWidth: 400 }) } } } }
    variants(first: 100) {
      nodes {
        id title price compareAtPrice sku inventoryQuantity inventoryPolicy
        selectedOptions { name value }
        inventoryItem { id tracked }
      }
    }
  }
  locations(first: 1) { nodes { id name } }
  productTypes(first: 50) { nodes }
}`;

function EditorProduto({ id }) {
  const gid = `gid://shopify/Product/${id}`;
  const [p, setP] = useState(null);
  const [form, setForm] = useState(null);
  const [variantes, setVariantes] = useState([]);
  const [local, setLocal] = useState(null);
  const [tipos, setTipos] = useState([]);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [nova, setNova] = useState({});
  const inputFoto = useRef(null);
  const navigate = useNavigate();

  const carregar = useCallback(async () => {
    try {
      const d = await gql(Q_PRODUTO, { id: gid });
      if (!d.product) return setErro("Produto não encontrado.");
      const pr = d.product;
      setP(pr);
      setLocal(d.locations.nodes[0]);
      setTipos(d.productTypes.nodes.filter(Boolean));
      setForm({
        title: pr.title,
        handle: pr.handle,
        status: pr.status,
        productType: pr.productType,
        descriptionHtml: pr.descriptionHtml,
        destaque: pr.tags.includes("destaque"),
        confira: pr.tags.includes("confira"),
        tags: pr.tags.filter((t) => t !== "destaque" && t !== "confira").join(", "),
      });
      setVariantes(
        pr.variants.nodes.map((v) => ({
          ...v,
          _preco: v.price,
          _cheio: v.compareAtPrice || "",
          _sku: v.sku || "",
          _estoque: v.inventoryQuantity ?? 0,
          _continuar: v.inventoryPolicy === "CONTINUE",
        }))
      );
    } catch (e) {
      setErro(e.message);
    }
  }, [gid]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function acao(fn, msg) {
    setErro("");
    setOk("");
    setOcupado(true);
    try {
      await fn();
      if (msg) setOk(msg);
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  }

  const salvar = () =>
    acao(async () => {
      const tags = [
        ...form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        ...(form.destaque ? ["destaque"] : []),
        ...(form.confira ? ["confira"] : []),
      ];
      await mut(
        `mutation($p: ProductUpdateInput!) { productUpdate(product: $p) { product { id } userErrors { message } } }`,
        {
          p: {
            id: gid,
            title: form.title,
            handle: form.handle,
            status: form.status,
            productType: form.productType,
            descriptionHtml: form.descriptionHtml,
            tags,
          },
        },
        "productUpdate"
      );

      const mudaram = variantes.filter(
        (v) =>
          v._preco !== v.price ||
          (v._cheio || null) !== (v.compareAtPrice || null) ||
          v._sku !== (v.sku || "") ||
          v._continuar !== (v.inventoryPolicy === "CONTINUE")
      );
      if (mudaram.length) {
        await mut(
          `mutation($pid: ID!, $v: [ProductVariantsBulkInput!]!) {
            productVariantsBulkUpdate(productId: $pid, variants: $v) { product { id } userErrors { message } }
          }`,
          {
            pid: gid,
            v: mudaram.map((v) => ({
              id: v.id,
              price: String(v._preco).replace(",", "."),
              compareAtPrice: v._cheio ? String(v._cheio).replace(",", ".") : null,
              inventoryPolicy: v._continuar ? "CONTINUE" : "DENY",
              inventoryItem: { sku: v._sku, tracked: true },
            })),
          },
          "productVariantsBulkUpdate"
        );
      }

      const estoque = variantes.filter((v) => Number(v._estoque) !== (v.inventoryQuantity ?? 0));
      if (estoque.length && local) {
        await mut(
          `mutation($in: InventorySetQuantitiesInput!) { inventorySetQuantities(input: $in) { userErrors { message } } }`,
          {
            in: {
              name: "available",
              reason: "correction",
              quantities: estoque.map((v) => ({
                inventoryItemId: v.inventoryItem.id,
                locationId: local.id,
                quantity: Number(v._estoque) || 0,
                changeFromQuantity: v.inventoryQuantity ?? 0,
              })),
            },
          },
          "inventorySetQuantities"
        );
      }
    }, "Salvo na Shopify — o site já mostra na próxima visita.");

  const enviarFotos = (e) => {
    const arquivos = [...(e.target.files || [])];
    e.target.value = "";
    if (!arquivos.length) return;
    acao(async () => {
      const media = [];
      for (const a of arquivos) {
        const url = await subirImagem(a);
        media.push({ originalSource: url, mediaContentType: "IMAGE", alt: form.title });
      }
      await mut(
        `mutation($p: ProductUpdateInput!, $m: [CreateMediaInput!]) { productUpdate(product: $p, media: $m) { product { id } userErrors { message } } }`,
        { p: { id: gid }, m: media },
        "productUpdate"
      );
      // a Shopify processa as imagens em segundo plano
      await new Promise((r) => setTimeout(r, 1500));
    }, `${arquivos.length} foto(s) enviada(s).`);
  };

  const tirarFoto = (mediaId) =>
    acao(
      () =>
        mut(
          `mutation($f: [FileUpdateInput!]!) { fileUpdate(files: $f) { files { id } userErrors { message } } }`,
          { f: [{ id: mediaId, referencesToRemove: [gid] }] },
          "fileUpdate"
        ),
      "Foto removida do produto."
    );

  const capa = (mediaId) =>
    acao(
      () =>
        mut(
          `mutation($id: ID!, $m: [MoveInput!]!) { productReorderMedia(id: $id, moves: $m) { job { id } userErrors: mediaUserErrors { message } } }`,
          { id: gid, m: [{ id: mediaId, newPosition: "0" }] },
          "productReorderMedia"
        ),
      "Capa trocada."
    );

  const addVariante = () =>
    acao(async () => {
      const optionValues = p.options.map((o) => ({ optionName: o.name, name: (nova[o.name] || "").trim() }));
      if (optionValues.some((o) => !o.name)) throw new Error("Preencha todas as opções da nova variante.");
      await mut(
        `mutation($pid: ID!, $v: [ProductVariantsBulkInput!]!) {
          productVariantsBulkCreate(productId: $pid, variants: $v) { product { id } userErrors { message } }
        }`,
        {
          pid: gid,
          v: [
            {
              optionValues,
              price: String(nova._preco || variantes[0]?.price || "0").replace(",", "."),
              inventoryItem: { tracked: true },
              inventoryQuantities: local ? [{ locationId: local.id, availableQuantity: Number(nova._estoque) || 0 }] : undefined,
            },
          ],
        },
        "productVariantsBulkCreate"
      );
      setNova({});
    }, "Variante criada.");

  const tirarVariante = (v) => {
    if (!window.confirm(`Apagar a variante "${v.title}"?`)) return;
    acao(
      () =>
        mut(
          `mutation($pid: ID!, $ids: [ID!]!) { productVariantsBulkDelete(productId: $pid, variantsIds: $ids) { product { id } userErrors { message } } }`,
          { pid: gid, ids: [v.id] },
          "productVariantsBulkDelete"
        ),
      "Variante apagada."
    );
  };

  const apagarProduto = () => {
    if (!window.confirm(`Apagar "${p.title}" de vez da Shopify? Isso não tem volta — prefira Arquivar.`)) return;
    acao(async () => {
      await mut(
        `mutation($in: ProductDeleteInput!) { productDelete(input: $in) { deletedProductId userErrors { message } } }`,
        { in: { id: gid } },
        "productDelete"
      );
      navigate("/admin/produtos");
    });
  };

  if (!p || !form) {
    return (
      <div className="adm__pagina">
        <Link className="adm__voltar" to="/admin/produtos">
          ← Produtos
        </Link>
        {erro ? <p className="adm__erro">{erro}</p> : <p className="adm__vazio-txt">Carregando produto…</p>}
      </div>
    );
  }

  const muda = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const mudaV = (vid, k, valor) => setVariantes((vs) => vs.map((v) => (v.id === vid ? { ...v, [k]: valor } : v)));
  const semOpcoes = p.options.length === 1 && p.options[0].values.length === 1 && p.options[0].values[0] === "Default Title";

  return (
    <div className="adm__pagina">
      <Link className="adm__voltar" to="/admin/produtos">
        ← Produtos
      </Link>
      <header className="adm__cabeca adm__cabeca--linha">
        <div>
          <p className="adm__ola">
            <StatusBadge mapa={STATUS_PROD} valor={p.status} />
          </p>
          <h1 className="adm__titulo">{p.title}</h1>
        </div>
        <div className="adm__acoes">
          {p.status === "ACTIVE" && (
            <a className="adm__btn-fino" href={`/produto/${p.handle}`} target="_blank" rel="noreferrer">
              Ver no site ↗
            </a>
          )}
          <a className="adm__btn-fino" href={`${LOJA_ADMIN}/products/${id}`} target="_blank" rel="noreferrer">
            Abrir na Shopify ↗
          </a>
          <button type="button" className="adm__btn" onClick={salvar} disabled={ocupado}>
            {ocupado ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </header>

      {erro && <p className="adm__erro">{erro}</p>}
      {ok && <p className="adm__ok">{ok}</p>}

      <div className="adm__ficha">
        <section className="adm__painel">
          <div className="adm__form-grid">
            <label className="adm__campo adm__campo--todo">
              <span>Nome</span>
              <input value={form.title} onChange={muda("title")} />
            </label>
            <label className="adm__campo">
              <span>Status</span>
              <select value={form.status} onChange={muda("status")}>
                <option value="ACTIVE">À venda (aparece no site)</option>
                <option value="DRAFT">Rascunho (escondido)</option>
                <option value="ARCHIVED">Arquivado</option>
              </select>
            </label>
            <label className="adm__campo">
              <span>Categoria (tipo)</span>
              <input list="adm-tipos" value={form.productType} onChange={muda("productType")} />
              <datalist id="adm-tipos">
                {tipos.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </label>
            <label className="adm__campo adm__campo--todo">
              <span>Descrição (aceita HTML simples)</span>
              <textarea rows={6} value={form.descriptionHtml} onChange={muda("descriptionHtml")} />
            </label>
            <label className="adm__campo">
              <span>Endereço (URL /produto/…)</span>
              <input value={form.handle} onChange={muda("handle")} />
            </label>
            <label className="adm__campo">
              <span>Tags (vírgula)</span>
              <input value={form.tags} onChange={muda("tags")} />
            </label>
            <label className="adm__check">
              <input type="checkbox" checked={form.destaque} onChange={muda("destaque")} />
              Destaque na home (lançamentos)
            </label>
            <label className="adm__check">
              <input type="checkbox" checked={form.confira} onChange={muda("confira")} />
              Mostrar em “Confira também”
            </label>
          </div>

          <h2 className="adm__bloco-titulo">Fotos</h2>
          <div className="adm__galeria">
            {p.media.nodes.map((m, i) => (
              <figure key={m.id} className={i === 0 ? "is-capa" : undefined}>
                {m.preview?.image?.url ? <img src={m.preview.image.url} alt={m.alt || ""} /> : <span className="adm__foto-vazia" />}
                <figcaption>
                  {i === 0 ? (
                    <span>Capa</span>
                  ) : (
                    <button type="button" onClick={() => capa(m.id)} disabled={ocupado}>
                      Virar capa
                    </button>
                  )}
                  <button type="button" onClick={() => tirarFoto(m.id)} disabled={ocupado}>
                    Remover
                  </button>
                </figcaption>
              </figure>
            ))}
            <button type="button" className="adm__galeria-add" onClick={() => inputFoto.current?.click()} disabled={ocupado}>
              + Fotos
            </button>
            <input ref={inputFoto} type="file" accept="image/*" multiple hidden onChange={enviarFotos} />
          </div>
        </section>

        <section className="adm__painel">
          <h2 className="adm__bloco-titulo">Variantes, preço e estoque</h2>
          <p className="adm__cel-fraca">
            Estoque do local “{local?.name}”. Com estoque 0 a variante aparece como esgotada no site — a não ser
            que “vender sem estoque” esteja marcado (encomenda).
          </p>
          <div className="adm__variantes-tab">
            {variantes.map((v) => (
              <div key={v.id} className="adm__var">
                <strong>{semOpcoes ? "Peça única" : v.title}</strong>
                <label>
                  <span>Preço</span>
                  <input value={v._preco} onChange={(e) => mudaV(v.id, "_preco", e.target.value)} inputMode="decimal" />
                </label>
                <label>
                  <span>Preço “de”</span>
                  <input value={v._cheio} onChange={(e) => mudaV(v.id, "_cheio", e.target.value)} inputMode="decimal" placeholder="—" />
                </label>
                <label>
                  <span>Estoque</span>
                  <input type="number" value={v._estoque} onChange={(e) => mudaV(v.id, "_estoque", e.target.value)} />
                </label>
                <label>
                  <span>SKU</span>
                  <input value={v._sku} onChange={(e) => mudaV(v.id, "_sku", e.target.value)} />
                </label>
                <label className="adm__check">
                  <input type="checkbox" checked={v._continuar} onChange={(e) => mudaV(v.id, "_continuar", e.target.checked)} />
                  vender sem estoque
                </label>
                {variantes.length > 1 && (
                  <button type="button" className="adm__x" onClick={() => tirarVariante(v)} title="Apagar variante">
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          {!semOpcoes && (
            <div className="adm__var adm__var--nova">
              <strong>Nova variante</strong>
              {p.options.map((o) => (
                <label key={o.id}>
                  <span>{o.name}</span>
                  <input
                    list={`adm-op-${o.id}`}
                    value={nova[o.name] || ""}
                    onChange={(e) => setNova((n) => ({ ...n, [o.name]: e.target.value }))}
                  />
                  <datalist id={`adm-op-${o.id}`}>
                    {o.values.map((x) => (
                      <option key={x} value={x} />
                    ))}
                  </datalist>
                </label>
              ))}
              <label>
                <span>Preço</span>
                <input value={nova._preco || ""} onChange={(e) => setNova((n) => ({ ...n, _preco: e.target.value }))} placeholder={variantes[0]?.price} />
              </label>
              <label>
                <span>Estoque</span>
                <input type="number" value={nova._estoque || ""} onChange={(e) => setNova((n) => ({ ...n, _estoque: e.target.value }))} />
              </label>
              <button type="button" className="adm__btn-fino" onClick={addVariante} disabled={ocupado}>
                Adicionar
              </button>
            </div>
          )}

          <p className="adm__cel-fraca" style={{ marginTop: 24 }}>
            Opções novas (ex.: Tamanho) e reordenação de variantes: <a href={`${LOJA_ADMIN}/products/${id}`} target="_blank" rel="noreferrer">editor da Shopify ↗</a>
          </p>
          <button type="button" className="adm__btn-fino adm__btn-perigo" onClick={apagarProduto} disabled={ocupado}>
            Apagar produto
          </button>
        </section>
      </div>
    </div>
  );
}
