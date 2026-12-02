import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { gql, mut, brl, data, LOJA_ADMIN, idNum } from "../../lib/admin";
import RoloScroll from "../RoloScroll";

// CLIENTES — a base de clientes da Shopify. Quem compra pelo site ou
// cria conta no checkout aparece aqui; editar aqui edita na Shopify.
const Q = `
query Clientes($q: String) {
  customers(first: 100, query: $q, sortKey: UPDATED_AT, reverse: true) {
    nodes {
      id displayName firstName lastName email phone note tags createdAt
      numberOfOrders amountSpent { amount }
      defaultAddress { city provinceCode }
      emailMarketingConsent { marketingState }
    }
  }
}`;

const VAZIO = { firstName: "", lastName: "", email: "", phone: "", note: "", tags: "" };

export default function AdminClientes() {
  const [params] = useSearchParams();
  const [busca, setBusca] = useState(params.get("q") || "");
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [aberto, setAberto] = useState(null); // id ou "novo"
  const [form, setForm] = useState(VAZIO);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const d = await gql(Q, { q: busca.trim() || null });
      setLista(d.customers.nodes);
    } catch (e) {
      setErro(e.message);
    }
  }, [busca]);

  useEffect(() => {
    const t = setTimeout(carregar, busca ? 350 : 0);
    return () => clearTimeout(t);
  }, [carregar, busca]);

  function abrir(c) {
    if (aberto === (c?.id || "novo")) return setAberto(null);
    setAberto(c?.id || "novo");
    setForm(
      c
        ? {
            firstName: c.firstName || "",
            lastName: c.lastName || "",
            email: c.email || "",
            phone: c.phone || "",
            note: c.note || "",
            tags: c.tags.join(", "),
          }
        : VAZIO
    );
  }

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setOk("");
    setOcupado(true);
    try {
      const input = {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email || null,
        phone: form.phone || null,
        note: form.note,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      };
      if (aberto === "novo") {
        await mut(
          `mutation($in: CustomerInput!) { customerCreate(input: $in) { customer { id } userErrors { message } } }`,
          { in: input },
          "customerCreate"
        );
      } else {
        await mut(
          `mutation($in: CustomerInput!) { customerUpdate(input: $in) { customer { id } userErrors { message } } }`,
          { in: { id: aberto, ...input } },
          "customerUpdate"
        );
      }
      setOk("Cliente salvo na Shopify.");
      setAberto(null);
      await carregar();
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  const campo = (k, rot, tipo = "text", todo = false) => (
    <label className={`adm__campo${todo ? " adm__campo--todo" : ""}`}>
      <span>{rot}</span>
      <input type={tipo} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
    </label>
  );

  const formulario = (
    <form className="adm__form" onSubmit={salvar}>
      <div className="adm__form-grid">
        {campo("firstName", "Nome")}
        {campo("lastName", "Sobrenome")}
        {campo("email", "E-mail", "email")}
        {campo("phone", "Telefone (+55…)", "tel")}
        {campo("tags", "Tags (vírgula)", "text", true)}
        <label className="adm__campo adm__campo--todo">
          <span>Observação</span>
          <textarea rows={2} value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
        </label>
      </div>
      <div className="adm__acoes">
        <button className="adm__btn" disabled={ocupado}>
          Salvar
        </button>
        <button type="button" className="adm__btn-fino" onClick={() => setAberto(null)}>
          Fechar
        </button>
        {aberto !== "novo" && (
          <a className="adm__btn-fino" href={`${LOJA_ADMIN}/customers/${idNum(aberto)}`} target="_blank" rel="noreferrer">
            Endereços e histórico na Shopify ↗
          </a>
        )}
      </div>
    </form>
  );

  return (
    <div className="adm__pagina">
      <header className="adm__cabeca adm__cabeca--linha">
        <div>
          <p className="adm__ola">Base da Shopify</p>
          <h1 className="adm__titulo">Clientes</h1>
        </div>
        <button type="button" className="adm__btn" onClick={() => abrir(null)}>
          + Novo cliente
        </button>
      </header>

      <div className="adm__ferramentas">
        <input
          className="adm__busca"
          type="search"
          placeholder="Buscar nome, e-mail ou telefone"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {erro && <p className="adm__erro">{erro}</p>}
      {ok && <p className="adm__ok">{ok}</p>}
      {aberto === "novo" && <section className="adm__painel adm__painel--destaque">{formulario}</section>}

      {!lista ? (
        <p className="adm__vazio-txt">Carregando clientes…</p>
      ) : lista.length === 0 ? (
        <p className="adm__vazio-txt">{busca ? "Ninguém com esse termo." : "Nenhum cliente ainda."}</p>
      ) : (
        <RoloScroll className="adm__tabela-rolo">
          <table className="adm__tabela">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Cidade</th>
                <th className="adm__col-num">Pedidos</th>
                <th className="adm__col-num">Total gasto</th>
                <th>Desde</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => [
                <tr key={c.id} className={`adm__linha${aberto === c.id ? " is-aberta" : ""}`} onClick={() => abrir(c)}>
                  <td>
                    {c.displayName || "—"}
                    <span className="adm__cel-sub">{[c.email, c.phone].filter(Boolean).join(" · ")}</span>
                  </td>
                  <td className="adm__cel-fraca">
                    {c.defaultAddress ? `${c.defaultAddress.city}/${c.defaultAddress.provinceCode}` : "—"}
                  </td>
                  <td className="adm__col-num">{c.numberOfOrders}</td>
                  <td className="adm__col-num">{brl(c.amountSpent.amount)}</td>
                  <td className="adm__cel-fraca">{data(c.createdAt)}</td>
                </tr>,
                aberto === c.id && (
                  <tr key={`${c.id}-ed`} className="adm__detalhe-linha">
                    <td colSpan={5}>{formulario}</td>
                  </tr>
                ),
              ])}
            </tbody>
          </table>
        </RoloScroll>
      )}
    </div>
  );
}
