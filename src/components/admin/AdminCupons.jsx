import { useCallback, useEffect, useState } from "react";
import { gql, mut, brl, data } from "../../lib/admin";
import { StatusBadge } from "./StatusBadge";
import RoloScroll from "../RoloScroll";

// CUPONS — códigos de desconto da Shopify. O cliente digita o código no
// checkout da Shopify; a regra (validade, mínimo, limite de usos) é
// aplicada lá. Criado aqui = aparece em Descontos na Shopify, e vice-versa.
const Q = `
{
  codeDiscountNodes(first: 100, sortKey: CREATED_AT, reverse: true) {
    nodes {
      id
      codeDiscount {
        __typename
        ... on DiscountCodeBasic {
          title status startsAt endsAt usageLimit asyncUsageCount appliesOncePerCustomer
          codes(first: 1) { nodes { code } }
          customerGets { value {
            ... on DiscountPercentage { percentage }
            ... on DiscountAmount { amount { amount } }
          } }
          minimumRequirement { ... on DiscountMinimumSubtotal { greaterThanOrEqualToSubtotal { amount } } }
        }
        ... on DiscountCodeFreeShipping {
          title status startsAt endsAt usageLimit asyncUsageCount appliesOncePerCustomer
          codes(first: 1) { nodes { code } }
          minimumRequirement { ... on DiscountMinimumSubtotal { greaterThanOrEqualToSubtotal { amount } } }
        }
        ... on DiscountCodeBxgy { title status asyncUsageCount codes(first: 1) { nodes { code } } }
      }
    }
  }
}`;

const STATUS_CUPOM = {
  ACTIVE: { rotulo: "Ativo", tom: "ok" },
  SCHEDULED: { rotulo: "Agendado", tom: "andando" },
  EXPIRED: { rotulo: "Expirado", tom: "ruim" },
};

const VAZIO = { id: null, codigo: "", tipo: "percentual", valor: "", minimo: "", inicio: "", fim: "", limite: "", umPorCliente: false };

function paraForm(n) {
  const c = n.codeDiscount;
  const v = c.customerGets?.value;
  return {
    id: n.id,
    tipoGql: c.__typename,
    codigo: c.codes.nodes[0]?.code || "",
    tipo: c.__typename === "DiscountCodeFreeShipping" ? "frete" : v?.percentage != null ? "percentual" : "fixo",
    valor: v?.percentage != null ? String(Math.round(v.percentage * 100)) : v?.amount ? v.amount.amount : "",
    minimo: c.minimumRequirement?.greaterThanOrEqualToSubtotal?.amount || "",
    inicio: c.startsAt ? c.startsAt.slice(0, 10) : "",
    fim: c.endsAt ? c.endsAt.slice(0, 10) : "",
    limite: c.usageLimit ? String(c.usageLimit) : "",
    umPorCliente: !!c.appliesOncePerCustomer,
  };
}

export default function AdminCupons() {
  const [lista, setLista] = useState(null);
  const [form, setForm] = useState(VAZIO);
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const d = await gql(Q);
      setLista(d.codeDiscountNodes.nodes.filter((n) => n.codeDiscount?.codes));
    } catch (e) {
      setErro(e.message);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function acao(fn, msg) {
    setErro("");
    setOk("");
    setOcupado(true);
    try {
      await fn();
      setOk(msg);
      await carregar();
      return true;
    } catch (e) {
      setErro(e.message);
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function salvar(e) {
    e.preventDefault();
    const codigo = form.codigo.trim().toUpperCase().replace(/\s+/g, "");
    if (codigo.length < 3) return setErro("O código precisa de pelo menos 3 letras.");
    const num = (s) => Number(String(s).replace(",", "."));
    if (form.tipo !== "frete" && !(num(form.valor) > 0)) return setErro("Informe o valor do desconto.");
    if (form.tipo === "percentual" && num(form.valor) > 90) return setErro("Desconto acima de 90% provavelmente é engano.");

    const comum = {
      title: codigo,
      code: codigo,
      startsAt: form.inicio ? `${form.inicio}T00:00:00-03:00` : new Date().toISOString(),
      endsAt: form.fim ? `${form.fim}T23:59:59-03:00` : null,
      usageLimit: form.limite ? Number(form.limite) : null,
      appliesOncePerCustomer: form.umPorCliente,
      context: { all: "ALL" },
      minimumRequirement: form.minimo
        ? { subtotal: { greaterThanOrEqualToSubtotal: num(form.minimo) } }
        : null,
      combinesWith: { productDiscounts: false, orderDiscounts: false, shippingDiscounts: true },
    };

    const ok = await acao(async () => {
      if (form.tipo === "frete") {
        const input = { ...comum, destination: { all: true } };
        if (form.id && form.tipoGql === "DiscountCodeFreeShipping") {
          await mut(
            `mutation($id: ID!, $d: DiscountCodeFreeShippingInput!) { discountCodeFreeShippingUpdate(id: $id, freeShippingCodeDiscount: $d) { codeDiscountNode { id } userErrors { message } } }`,
            { id: form.id, d: input },
            "discountCodeFreeShippingUpdate"
          );
        } else {
          await mut(
            `mutation($d: DiscountCodeFreeShippingInput!) { discountCodeFreeShippingCreate(freeShippingCodeDiscount: $d) { codeDiscountNode { id } userErrors { message } } }`,
            { d: input },
            "discountCodeFreeShippingCreate"
          );
        }
      } else {
        const input = {
          ...comum,
          customerGets: {
            items: { all: true },
            value:
              form.tipo === "percentual"
                ? { percentage: num(form.valor) / 100 }
                : { discountAmount: { amount: num(form.valor), appliesOnEachItem: false } },
          },
        };
        if (form.id && form.tipoGql === "DiscountCodeBasic") {
          await mut(
            `mutation($id: ID!, $d: DiscountCodeBasicInput!) { discountCodeBasicUpdate(id: $id, basicCodeDiscount: $d) { codeDiscountNode { id } userErrors { message } } }`,
            { id: form.id, d: input },
            "discountCodeBasicUpdate"
          );
        } else {
          await mut(
            `mutation($d: DiscountCodeBasicInput!) { discountCodeBasicCreate(basicCodeDiscount: $d) { codeDiscountNode { id } userErrors { message } } }`,
            { d: input },
            "discountCodeBasicCreate"
          );
        }
      }
    }, form.id ? `Cupom ${codigo} atualizado.` : `Cupom ${codigo} criado — já vale no checkout.`);
    if (ok) {
      setForm(VAZIO);
      setAberto(false);
    }
  }

  const alternar = (n) => {
    const ativo = n.codeDiscount.status === "ACTIVE";
    const campo = ativo ? "discountCodeDeactivate" : "discountCodeActivate";
    acao(
      () => mut(`mutation($id: ID!) { ${campo}(id: $id) { codeDiscountNode { id } userErrors { message } } }`, { id: n.id }, campo),
      ativo ? "Cupom pausado." : "Cupom reativado."
    );
  };

  const apagar = (n) => {
    if (!window.confirm(`Apagar o cupom ${n.codeDiscount.codes.nodes[0]?.code}?`)) return;
    acao(
      () =>
        mut(
          `mutation($id: ID!) { discountCodeDelete(id: $id) { deletedCodeDiscountId userErrors { message } } }`,
          { id: n.id },
          "discountCodeDelete"
        ),
      "Cupom apagado."
    );
  };

  const m = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  function descreve(c) {
    if (c.__typename === "DiscountCodeFreeShipping") return "Frete grátis";
    if (c.__typename === "DiscountCodeBxgy") return "Leve X pague Y";
    const v = c.customerGets?.value;
    if (v?.percentage != null) return `${Math.round(v.percentage * 100)}% off`;
    if (v?.amount) return `${brl(v.amount.amount)} off`;
    return "—";
  }

  return (
    <div className="adm__pagina">
      <header className="adm__cabeca adm__cabeca--linha">
        <div>
          <p className="adm__ola">Descontos da Shopify</p>
          <h1 className="adm__titulo">Cupons</h1>
        </div>
        <button
          type="button"
          className="adm__btn"
          onClick={() => {
            setForm(VAZIO);
            setAberto((a) => !a);
          }}
        >
          + Novo cupom
        </button>
      </header>

      {erro && <p className="adm__erro">{erro}</p>}
      {ok && <p className="adm__ok">{ok}</p>}

      {aberto && (
        <section className="adm__painel adm__painel--destaque">
          <form className="adm__form" onSubmit={salvar}>
            <h2 className="adm__bloco-titulo">{form.id ? `Editar ${form.codigo}` : "Novo cupom"}</h2>
            <div className="adm__form-grid">
              <label className="adm__campo">
                <span>Código</span>
                <input value={form.codigo} onChange={m("codigo")} placeholder="GNATION10" />
              </label>
              <label className="adm__campo">
                <span>Tipo</span>
                <select value={form.tipo} onChange={m("tipo")} disabled={!!form.id}>
                  <option value="percentual">% de desconto</option>
                  <option value="fixo">Valor fixo (R$)</option>
                  <option value="frete">Frete grátis</option>
                </select>
              </label>
              {form.tipo !== "frete" && (
                <label className="adm__campo">
                  <span>{form.tipo === "percentual" ? "Desconto (%)" : "Desconto (R$)"}</span>
                  <input value={form.valor} onChange={m("valor")} inputMode="decimal" />
                </label>
              )}
              <label className="adm__campo">
                <span>Pedido mínimo (R$)</span>
                <input value={form.minimo} onChange={m("minimo")} inputMode="decimal" placeholder="sem mínimo" />
              </label>
              <label className="adm__campo">
                <span>Começa em</span>
                <input type="date" value={form.inicio} onChange={m("inicio")} />
              </label>
              <label className="adm__campo">
                <span>Termina em</span>
                <input type="date" value={form.fim} onChange={m("fim")} />
              </label>
              <label className="adm__campo">
                <span>Limite de usos (total)</span>
                <input type="number" min="1" value={form.limite} onChange={m("limite")} placeholder="ilimitado" />
              </label>
              <label className="adm__check">
                <input type="checkbox" checked={form.umPorCliente} onChange={m("umPorCliente")} />
                Um uso por cliente
              </label>
            </div>
            <div className="adm__acoes">
              <button className="adm__btn" disabled={ocupado}>
                {form.id ? "Salvar" : "Criar cupom"}
              </button>
              <button type="button" className="adm__btn-fino" onClick={() => setAberto(false)}>
                Fechar
              </button>
            </div>
          </form>
        </section>
      )}

      {!lista ? (
        <p className="adm__vazio-txt">Carregando cupons…</p>
      ) : lista.length === 0 ? (
        <p className="adm__vazio-txt">Nenhum cupom ainda.</p>
      ) : (
        <RoloScroll className="adm__tabela-rolo">
          <table className="adm__tabela">
            <thead>
              <tr>
                <th>Código</th>
                <th>Desconto</th>
                <th>Validade</th>
                <th className="adm__col-num">Usos</th>
                <th>Status</th>
                <th className="adm__col-acao">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((n) => {
                const c = n.codeDiscount;
                return (
                  <tr key={n.id}>
                    <td className="adm__cel-id">{c.codes.nodes[0]?.code}</td>
                    <td>
                      {descreve(c)}
                      {c.minimumRequirement?.greaterThanOrEqualToSubtotal && (
                        <span className="adm__cel-sub">mín. {brl(c.minimumRequirement.greaterThanOrEqualToSubtotal.amount)}</span>
                      )}
                    </td>
                    <td className="adm__cel-fraca">
                      {data(c.startsAt)} → {c.endsAt ? data(c.endsAt) : "sem fim"}
                    </td>
                    <td className="adm__col-num">
                      {c.asyncUsageCount}
                      {c.usageLimit ? ` / ${c.usageLimit}` : ""}
                    </td>
                    <td>
                      <StatusBadge mapa={STATUS_CUPOM} valor={c.status} />
                    </td>
                    <td className="adm__col-acao">
                      <div className="adm__acoes">
                        {c.__typename !== "DiscountCodeBxgy" && (
                          <button
                            type="button"
                            className="adm__btn-fino"
                            onClick={() => {
                              setForm(paraForm(n));
                              setAberto(true);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            Editar
                          </button>
                        )}
                        <button type="button" className="adm__btn-fino" disabled={ocupado} onClick={() => alternar(n)}>
                          {c.status === "ACTIVE" ? "Pausar" : "Ativar"}
                        </button>
                        <button type="button" className="adm__btn-fino adm__btn-perigo" disabled={ocupado} onClick={() => apagar(n)}>
                          Apagar
                        </button>
                      </div>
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
