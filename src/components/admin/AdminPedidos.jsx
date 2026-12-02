import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { gql, mut, brl, data, idNum, LOJA_ADMIN } from "../../lib/admin";
import { StatusPedido } from "./StatusBadge";
import RoloScroll from "../RoloScroll";

// PEDIDOS — os pedidos da Shopify, ao vivo. Pedido feito no site, no
// admin da Shopify ou em qualquer canal aparece aqui; o que se muda aqui
// (envio, pagamento, itens, endereço, cancelamento) muda lá.
const FILTROS = [
  { id: "todos", rotulo: "Todos", q: "" },
  { id: "enviar", rotulo: "Pagos a enviar", q: "financial_status:paid AND fulfillment_status:unfulfilled AND -status:cancelled" },
  { id: "pendente", rotulo: "Pagamento pendente", q: "financial_status:pending AND -status:cancelled" },
  { id: "enviados", rotulo: "Enviados", q: "fulfillment_status:shipped" },
  { id: "cancelados", rotulo: "Cancelados", q: "status:cancelled" },
];

const Q_LISTA = `
query Pedidos($q: String, $c: String) {
  orders(first: 30, after: $c, sortKey: CREATED_AT, reverse: true, query: $q) {
    pageInfo { hasNextPage endCursor }
    nodes {
      id name createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus
      totalPriceSet { shopMoney { amount } }
      customer { displayName email }
      email
      currentSubtotalLineItemsQuantity
    }
  }
}`;

export default function AdminPedidos() {
  const { id } = useParams();
  if (id) return <FichaPedido id={id} />;
  return <ListaPedidos />;
}

function ListaPedidos() {
  const [filtro, setFiltro] = useState("todos");
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState("");
  const [pedidos, setPedidos] = useState([]);
  const [pagina, setPagina] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const montarQuery = useCallback(() => {
    const f = FILTROS.find((x) => x.id === filtro).q;
    const t = termo.trim();
    return [f, t].filter(Boolean).join(" AND ") || null;
  }, [filtro, termo]);

  const carregar = useCallback(
    async (cursor = null) => {
      setCarregando(true);
      setErro("");
      try {
        const d = await gql(Q_LISTA, { q: montarQuery(), c: cursor });
        setPedidos((atual) => (cursor ? [...atual, ...d.orders.nodes] : d.orders.nodes));
        setPagina(d.orders.pageInfo);
      } catch (e) {
        setErro(e.message);
      } finally {
        setCarregando(false);
      }
    },
    [montarQuery]
  );

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <div className="adm__pagina">
      <header className="adm__cabeca">
        <p className="adm__ola">Operação</p>
        <h1 className="adm__titulo">Pedidos</h1>
      </header>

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
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setTermo(busca);
          }}
        >
          <input
            className="adm__busca"
            type="search"
            placeholder="Buscar nº, nome ou e-mail + Enter"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              if (!e.target.value) setTermo("");
            }}
          />
        </form>
      </div>

      {erro && <p className="adm__erro">{erro}</p>}

      {!carregando && pedidos.length === 0 ? (
        <p className="adm__vazio-txt">
          {filtro === "todos" && !termo ? "Nenhum pedido ainda." : "Nenhum pedido bate com esse filtro."}
        </p>
      ) : (
        <RoloScroll className="adm__tabela-rolo">
          <table className="adm__tabela">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Data</th>
                <th className="adm__col-num">Peças</th>
                <th className="adm__col-num">Valor</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {pedidos.map((p) => (
                <tr key={p.id} className="adm__linha">
                  <td className="adm__cel-id">
                    <Link to={`/admin/pedidos/${idNum(p.id)}`}>{p.name}</Link>
                  </td>
                  <td>
                    {p.customer?.displayName || "—"}
                    <span className="adm__cel-sub">{p.customer?.email || p.email}</span>
                  </td>
                  <td className="adm__cel-fraca">{data(p.createdAt, true)}</td>
                  <td className="adm__col-num">{p.currentSubtotalLineItemsQuantity}</td>
                  <td className="adm__col-num">{brl(p.totalPriceSet.shopMoney.amount)}</td>
                  <td>
                    <StatusPedido pedido={p} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </RoloScroll>
      )}

      {carregando && <p className="adm__vazio-txt">Carregando pedidos…</p>}
      {pagina?.hasNextPage && !carregando && (
        <button type="button" className="adm__btn-fino" onClick={() => carregar(pagina.endCursor)}>
          Carregar mais
        </button>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ ficha

const Q_PEDIDO = `
query Pedido($id: ID!) {
  order(id: $id) {
    id name createdAt cancelledAt closed note tags email phone
    displayFinancialStatus displayFulfillmentStatus canMarkAsPaid
    subtotalPriceSet { shopMoney { amount } }
    totalShippingPriceSet { shopMoney { amount } }
    totalDiscountsSet { shopMoney { amount } }
    totalPriceSet { shopMoney { amount } }
    discountCodes
    paymentGatewayNames
    customer { id displayName email phone }
    shippingAddress { firstName lastName address1 address2 city provinceCode zip countryCodeV2 phone }
    shippingLine { title }
    lineItems(first: 50) {
      nodes {
        id title variantTitle quantity currentQuantity sku
        image { url }
        originalUnitPriceSet { shopMoney { amount } }
      }
    }
    fulfillmentOrders(first: 10) {
      nodes { id status }
    }
    fulfillments(first: 10) {
      createdAt status
      trackingInfo { number url company }
    }
  }
}`;

const CAMPOS_END = [
  ["firstName", "Nome"],
  ["lastName", "Sobrenome"],
  ["address1", "Endereço"],
  ["address2", "Complemento"],
  ["city", "Cidade"],
  ["provinceCode", "UF"],
  ["zip", "CEP"],
  ["phone", "Telefone"],
];

function FichaPedido({ id }) {
  const gid = `gid://shopify/Order/${id}`;
  const [p, setP] = useState(null);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [nota, setNota] = useState("");
  const [tags, setTags] = useState("");
  const [end, setEnd] = useState({});
  const [rastreio, setRastreio] = useState({ number: "", company: "Correios", url: "" });
  const [qtds, setQtds] = useState({});
  const [novaVariante, setNovaVariante] = useState({ busca: "", opcoes: [], id: "", qtd: 1 });

  const carregar = useCallback(async () => {
    try {
      const d = await gql(Q_PEDIDO, { id: gid });
      if (!d.order) return setErro("Pedido não encontrado.");
      setP(d.order);
      setNota(d.order.note || "");
      setTags(d.order.tags.join(", "));
      setEnd(d.order.shippingAddress || {});
      setQtds(Object.fromEntries(d.order.lineItems.nodes.map((l) => [l.id, l.currentQuantity])));
    } catch (e) {
      setErro(e.message);
    }
  }, [gid]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function acao(fn, mensagem) {
    setErro("");
    setOk("");
    setOcupado(true);
    try {
      await fn();
      setOk(mensagem);
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  }

  const salvarDados = () =>
    acao(async () => {
      const shippingAddress = p.shippingAddress
        ? Object.fromEntries(CAMPOS_END.map(([k]) => [k, end[k] || ""]))
        : undefined;
      await mut(
        `mutation($input: OrderInput!) { orderUpdate(input: $input) { order { id } userErrors { message } } }`,
        {
          input: {
            id: gid,
            note: nota,
            tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
            ...(shippingAddress ? { shippingAddress } : {}),
          },
        },
        "orderUpdate"
      );
    }, "Pedido atualizado.");

  const marcarPago = () =>
    acao(
      () =>
        mut(
          `mutation($input: OrderMarkAsPaidInput!) { orderMarkAsPaid(input: $input) { order { id } userErrors { message } } }`,
          { input: { id: gid } },
          "orderMarkAsPaid"
        ),
      "Pedido marcado como pago."
    );

  const enviar = () =>
    acao(async () => {
      const abertas = p.fulfillmentOrders.nodes.filter((f) => ["OPEN", "IN_PROGRESS", "SCHEDULED"].includes(f.status));
      if (!abertas.length) throw new Error("Não há itens pendentes de envio.");
      const trackingInfo = rastreio.number
        ? { number: rastreio.number, company: rastreio.company || undefined, url: rastreio.url || undefined }
        : undefined;
      await mut(
        `mutation($f: FulfillmentInput!) { fulfillmentCreate(fulfillment: $f) { fulfillment { id } userErrors { message } } }`,
        {
          f: {
            notifyCustomer: true,
            trackingInfo,
            lineItemsByFulfillmentOrder: abertas.map((f) => ({ fulfillmentOrderId: f.id })),
          },
        },
        "fulfillmentCreate"
      );
    }, "Envio registrado — o cliente recebeu o e-mail com o rastreio.");

  const cancelar = () => {
    if (!window.confirm(`Cancelar ${p.name}? Estoque volta e o pagamento é reembolsado.`)) return;
    acao(
      () =>
        mut(
          `mutation($id: ID!) {
            orderCancel(orderId: $id, reason: CUSTOMER, restock: true, notifyCustomer: true,
              refundMethod: { originalPaymentMethodsRefund: true }) {
              job { id } userErrors: orderCancelUserErrors { message }
            }
          }`,
          { id: gid },
          "orderCancel"
        ),
      "Cancelamento enviado (pode levar alguns segundos pra refletir)."
    );
  };

  async function buscarVariantes(texto) {
    setNovaVariante((n) => ({ ...n, busca: texto }));
    if (texto.trim().length < 2) return;
    const d = await gql(
      `query($q: String) { productVariants(first: 15, query: $q) { nodes { id title price product { title } } } }`,
      { q: texto }
    );
    setNovaVariante((n) => ({ ...n, opcoes: d.productVariants.nodes }));
  }

  // Edição de itens: abre uma sessão de edição na Shopify, aplica as
  // mudanças de quantidade (0 = remove) e a peça nova, e confirma. A
  // Shopify recalcula total e cobra/devolve a diferença.
  const salvarItens = () =>
    acao(async () => {
      const ini = await mut(
        `mutation($id: ID!) { orderEditBegin(id: $id) { calculatedOrder { id lineItems(first: 50) { nodes { id } } } userErrors { message } } }`,
        { id: gid },
        "orderEditBegin"
      );
      const calc = ini.calculatedOrder;
      const calcPorNum = Object.fromEntries(calc.lineItems.nodes.map((l) => [idNum(l.id), l.id]));
      let mudou = false;
      for (const l of p.lineItems.nodes) {
        const nova = Number(qtds[l.id]);
        if (Number.isFinite(nova) && nova !== l.currentQuantity) {
          const lineItemId = calcPorNum[idNum(l.id)];
          if (!lineItemId) continue;
          await mut(
            `mutation($id: ID!, $li: ID!, $q: Int!) { orderEditSetQuantity(id: $id, lineItemId: $li, quantity: $q, restock: true) { calculatedOrder { id } userErrors { message } } }`,
            { id: calc.id, li: lineItemId, q: nova },
            "orderEditSetQuantity"
          );
          mudou = true;
        }
      }
      if (novaVariante.id) {
        await mut(
          `mutation($id: ID!, $v: ID!, $q: Int!) { orderEditAddVariant(id: $id, variantId: $v, quantity: $q) { calculatedOrder { id } userErrors { message } } }`,
          { id: calc.id, v: novaVariante.id, q: Number(novaVariante.qtd) || 1 },
          "orderEditAddVariant"
        );
        mudou = true;
      }
      if (!mudou) throw new Error("Nada mudou nos itens.");
      await mut(
        `mutation($id: ID!) { orderEditCommit(id: $id, notifyCustomer: false, staffNote: "Editado pelo painel G-Nation") { order { id } userErrors { message } } }`,
        { id: calc.id },
        "orderEditCommit"
      );
      setNovaVariante({ busca: "", opcoes: [], id: "", qtd: 1 });
    }, "Itens do pedido atualizados.");

  if (!p) {
    return (
      <div className="adm__pagina">
        <Link className="adm__voltar" to="/admin/pedidos">
          ← Pedidos
        </Link>
        {erro ? <p className="adm__erro">{erro}</p> : <p className="adm__vazio-txt">Carregando pedido…</p>}
      </div>
    );
  }

  const v = (s) => s?.shopMoney?.amount;
  const cancelado = !!p.cancelledAt;
  const temAEnviar = p.fulfillmentOrders.nodes.some((f) => ["OPEN", "IN_PROGRESS", "SCHEDULED"].includes(f.status));

  return (
    <div className="adm__pagina">
      <Link className="adm__voltar" to="/admin/pedidos">
        ← Pedidos
      </Link>
      <header className="adm__cabeca adm__cabeca--linha">
        <div>
          <p className="adm__ola">{data(p.createdAt, true)}</p>
          <h1 className="adm__titulo">Pedido {p.name}</h1>
        </div>
        <StatusPedido pedido={p} />
      </header>

      {erro && <p className="adm__erro">{erro}</p>}
      {ok && <p className="adm__ok">{ok}</p>}

      <div className="adm__ficha">
        <section className="adm__painel">
          <h2 className="adm__bloco-titulo">Itens</h2>
          <ul className="adm__pecas">
            {p.lineItems.nodes.map((l) => (
              <li key={l.id}>
                {l.image?.url ? <img src={l.image.url} alt="" /> : <span className="adm__foto-vazia" />}
                <span>
                  <strong>{l.title}</strong>
                  <span className="adm__cel-fraca">
                    {[l.variantTitle, l.sku].filter(Boolean).join(" · ")} — {brl(v(l.originalUnitPriceSet))}
                  </span>
                </span>
                <input
                  className="adm__qtd"
                  type="number"
                  min="0"
                  value={qtds[l.id] ?? 0}
                  disabled={cancelado}
                  onChange={(e) => setQtds((q) => ({ ...q, [l.id]: e.target.value }))}
                  title="Quantidade (0 remove)"
                />
              </li>
            ))}
          </ul>

          {!cancelado && (
            <div className="adm__add-item">
              <input
                placeholder="Adicionar peça: buscar produto…"
                value={novaVariante.busca}
                onChange={(e) => buscarVariantes(e.target.value)}
              />
              {novaVariante.opcoes.length > 0 && (
                <select
                  value={novaVariante.id}
                  onChange={(e) => setNovaVariante((n) => ({ ...n, id: e.target.value }))}
                >
                  <option value="">Escolha a variante…</option>
                  {novaVariante.opcoes.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.product.title} — {o.title} ({brl(o.price)})
                    </option>
                  ))}
                </select>
              )}
              {novaVariante.id && (
                <input
                  type="number"
                  min="1"
                  className="adm__qtd"
                  value={novaVariante.qtd}
                  onChange={(e) => setNovaVariante((n) => ({ ...n, qtd: e.target.value }))}
                />
              )}
              <button type="button" className="adm__btn-fino" onClick={salvarItens} disabled={ocupado}>
                Salvar itens
              </button>
            </div>
          )}

          <dl className="adm__contas">
            <dt>Subtotal</dt>
            <dd>{brl(v(p.subtotalPriceSet))}</dd>
            <dt>Frete {p.shippingLine?.title ? `(${p.shippingLine.title})` : ""}</dt>
            <dd>{brl(v(p.totalShippingPriceSet))}</dd>
            {Number(v(p.totalDiscountsSet)) > 0 && (
              <>
                <dt>Desconto {p.discountCodes.length ? `(${p.discountCodes.join(", ")})` : ""}</dt>
                <dd>−{brl(v(p.totalDiscountsSet))}</dd>
              </>
            )}
            <dt className="adm__contas-total">Total</dt>
            <dd className="adm__contas-total">{brl(v(p.totalPriceSet))}</dd>
          </dl>
          <p className="adm__cel-fraca">Pagamento: {p.paymentGatewayNames.join(", ") || "—"}</p>
        </section>

        <section className="adm__painel">
          <h2 className="adm__bloco-titulo">Ações</h2>
          <div className="adm__acoes">
            {p.canMarkAsPaid && !cancelado && (
              <button type="button" className="adm__btn" onClick={marcarPago} disabled={ocupado}>
                Marcar como pago
              </button>
            )}
            {!cancelado && (
              <a className="adm__btn-fino" href={`${LOJA_ADMIN}/orders/${id}`} target="_blank" rel="noreferrer">
                Reembolsar / devolução na Shopify ↗
              </a>
            )}
            {!cancelado && (
              <button type="button" className="adm__btn-fino adm__btn-perigo" onClick={cancelar} disabled={ocupado}>
                Cancelar pedido
              </button>
            )}
          </div>

          {temAEnviar && !cancelado && (
            <div className="adm__envio">
              <h3>Despachar</h3>
              <div className="adm__form-grid">
                <label className="adm__campo">
                  <span>Código de rastreio</span>
                  <input
                    value={rastreio.number}
                    onChange={(e) => setRastreio((r) => ({ ...r, number: e.target.value }))}
                    placeholder="Opcional"
                  />
                </label>
                <label className="adm__campo">
                  <span>Transportadora</span>
                  <input
                    value={rastreio.company}
                    onChange={(e) => setRastreio((r) => ({ ...r, company: e.target.value }))}
                  />
                </label>
                <label className="adm__campo adm__campo--todo">
                  <span>Link de rastreio</span>
                  <input
                    value={rastreio.url}
                    onChange={(e) => setRastreio((r) => ({ ...r, url: e.target.value }))}
                    placeholder="https://rastreamento.correios.com.br/…"
                  />
                </label>
              </div>
              <button type="button" className="adm__btn" onClick={enviar} disabled={ocupado}>
                Marcar como enviado
              </button>
            </div>
          )}

          {p.fulfillments.length > 0 && (
            <div className="adm__envio">
              <h3>Envios</h3>
              {p.fulfillments.map((f, i) => (
                <p key={i} className="adm__cel-fraca">
                  {data(f.createdAt)} —{" "}
                  {f.trackingInfo.length
                    ? f.trackingInfo.map((t) =>
                        t.url ? (
                          <a key={t.number} href={t.url} target="_blank" rel="noreferrer">
                            {t.company} {t.number}
                          </a>
                        ) : (
                          `${t.company || ""} ${t.number || ""}`
                        )
                      )
                    : "sem rastreio"}
                </p>
              ))}
            </div>
          )}

          <h2 className="adm__bloco-titulo">Cliente</h2>
          <p>
            {p.customer ? (
              <Link to={`/admin/clientes?q=${encodeURIComponent(p.customer.email || "")}`}>{p.customer.displayName}</Link>
            ) : (
              "—"
            )}
            <span className="adm__cel-sub">{p.customer?.email || p.email}</span>
            <span className="adm__cel-sub">{p.customer?.phone || p.phone}</span>
          </p>

          {p.shippingAddress && (
            <>
              <h3>Endereço de entrega</h3>
              <div className="adm__form-grid">
                {CAMPOS_END.map(([k, rot]) => (
                  <label key={k} className={`adm__campo${k === "address1" ? " adm__campo--todo" : ""}`}>
                    <span>{rot}</span>
                    <input value={end[k] || ""} onChange={(e) => setEnd((x) => ({ ...x, [k]: e.target.value }))} />
                  </label>
                ))}
              </div>
            </>
          )}

          <label className="adm__campo adm__campo--todo">
            <span>Observação interna</span>
            <textarea rows={3} value={nota} onChange={(e) => setNota(e.target.value)} />
          </label>
          <label className="adm__campo adm__campo--todo">
            <span>Tags (separadas por vírgula)</span>
            <input value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
          <button type="button" className="adm__btn" onClick={salvarDados} disabled={ocupado}>
            Salvar dados do pedido
          </button>
        </section>
      </div>
    </div>
  );
}
