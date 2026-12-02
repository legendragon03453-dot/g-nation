import { useCallback, useEffect, useState } from "react";
import { gql, mut, brl, data, idNum, LOJA_ADMIN } from "../../lib/admin";
import RoloScroll from "../RoloScroll";

// CARRINHOS
//  • Abandonados: quem chegou no checkout da Shopify, deixou o e-mail e
//    não pagou. Cada um tem um link que reabre o carrinho exatamente
//    como ficou — é o que se manda pra recuperar a venda.
//  • Montados pela loja (pedidos em rascunho): você monta o carrinho
//    pelo cliente (atendimento no WhatsApp, por exemplo), ajusta peças e
//    desconto e manda o link de pagamento. Pagou → vira pedido.
const Q = `
query Carrinhos {
  abandonedCheckouts(first: 50, sortKey: CREATED_AT, reverse: true) {
    nodes {
      id name createdAt completedAt abandonedCheckoutUrl
      customer { displayName email phone }
      totalPriceSet { shopMoney { amount } }
      lineItems(first: 10) { nodes { title variantTitle quantity } }
    }
  }
  draftOrders(first: 50, sortKey: UPDATED_AT, reverse: true, query: "status:open") {
    nodes {
      id name createdAt status invoiceUrl email note2
      totalPriceSet { shopMoney { amount } }
      customer { displayName email }
      lineItems(first: 30) {
        nodes { id title variantTitle quantity variant { id } originalUnitPriceSet { shopMoney { amount } } }
      }
    }
  }
}`;

export default function AdminCarrinhos() {
  const [d, setD] = useState(null);
  const [aba, setAba] = useState("abandonados");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [editando, setEditando] = useState(null); // id do rascunho ou "novo"

  const carregar = useCallback(async () => {
    try {
      setD(await gql(Q));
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
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  }

  function copiar(txt) {
    navigator.clipboard?.writeText(txt).then(
      () => setOk("Link copiado."),
      () => setErro("Não deu pra copiar — selecione o link e copie à mão.")
    );
  }

  const abandonados = (d?.abandonedCheckouts.nodes || []).filter((c) => !c.completedAt);

  return (
    <div className="adm__pagina">
      <header className="adm__cabeca adm__cabeca--linha">
        <div>
          <p className="adm__ola">Recuperar e montar vendas</p>
          <h1 className="adm__titulo">Carrinhos</h1>
        </div>
        {aba === "rascunhos" && (
          <button type="button" className="adm__btn" onClick={() => setEditando("novo")}>
            + Montar carrinho
          </button>
        )}
      </header>

      <div className="adm__filtros">
        <button type="button" className={`adm__filtro${aba === "abandonados" ? " is-ativo" : ""}`} onClick={() => setAba("abandonados")}>
          Abandonados {abandonados.length ? <span>{abandonados.length}</span> : null}
        </button>
        <button type="button" className={`adm__filtro${aba === "rascunhos" ? " is-ativo" : ""}`} onClick={() => setAba("rascunhos")}>
          Montados pela loja {d?.draftOrders.nodes.length ? <span>{d.draftOrders.nodes.length}</span> : null}
        </button>
      </div>

      {erro && <p className="adm__erro">{erro}</p>}
      {ok && <p className="adm__ok">{ok}</p>}
      {!d && !erro && <p className="adm__vazio-txt">Carregando…</p>}

      {d && aba === "abandonados" &&
        (abandonados.length === 0 ? (
          <p className="adm__vazio-txt">
            Nenhum carrinho abandonado. Eles aparecem quando alguém preenche o e-mail no checkout e não paga.
          </p>
        ) : (
          <RoloScroll className="adm__tabela-rolo">
            <table className="adm__tabela">
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Cliente</th>
                  <th>Peças</th>
                  <th className="adm__col-num">Valor</th>
                  <th className="adm__col-acao">Recuperar</th>
                </tr>
              </thead>
              <tbody>
                {abandonados.map((c) => {
                  const zap = (c.customer?.phone || "").replace(/\D/g, "");
                  const msg = encodeURIComponent(
                    `Oi${c.customer?.displayName ? ` ${c.customer.displayName.split(" ")[0]}` : ""}! Vi que você deixou peças na sacola da G-Nation. Finaliza aqui: ${c.abandonedCheckoutUrl}`
                  );
                  return (
                    <tr key={c.id}>
                      <td className="adm__cel-fraca">{data(c.createdAt, true)}</td>
                      <td>
                        {c.customer?.displayName || "—"}
                        <span className="adm__cel-sub">{c.customer?.email}</span>
                      </td>
                      <td className="adm__cel-fraca">
                        {c.lineItems.nodes.map((l) => `${l.quantity}× ${l.title}${l.variantTitle ? ` (${l.variantTitle})` : ""}`).join(", ")}
                      </td>
                      <td className="adm__col-num">{brl(c.totalPriceSet.shopMoney.amount)}</td>
                      <td className="adm__col-acao">
                        <div className="adm__acoes">
                          <button type="button" className="adm__btn-fino" onClick={() => copiar(c.abandonedCheckoutUrl)}>
                            Copiar link
                          </button>
                          {zap && (
                            <a className="adm__btn-fino" href={`https://wa.me/${zap}?text=${msg}`} target="_blank" rel="noreferrer">
                              WhatsApp
                            </a>
                          )}
                          {c.customer?.email && (
                            <a
                              className="adm__btn-fino"
                              href={`mailto:${c.customer.email}?subject=${encodeURIComponent("Sua sacola G-Nation")}&body=${msg}`}
                            >
                              E-mail
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </RoloScroll>
        ))}

      {d && aba === "rascunhos" && (
        <>
          {editando && (
            <EditorRascunho
              rascunho={d.draftOrders.nodes.find((x) => x.id === editando)}
              ocupado={ocupado}
              fechar={() => setEditando(null)}
              salvar={(fn, msg) => acao(fn, msg).then(() => setEditando(null))}
            />
          )}
          {d.draftOrders.nodes.length === 0 ? (
            <p className="adm__vazio-txt">Nenhum carrinho montado. Use “Montar carrinho” pra criar um link de pagamento.</p>
          ) : (
            <RoloScroll className="adm__tabela-rolo">
              <table className="adm__tabela">
                <thead>
                  <tr>
                    <th>Carrinho</th>
                    <th>Cliente</th>
                    <th>Peças</th>
                    <th className="adm__col-num">Total</th>
                    <th className="adm__col-acao">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {d.draftOrders.nodes.map((r) => (
                    <tr key={r.id}>
                      <td className="adm__cel-id">
                        {r.name}
                        <span className="adm__cel-sub">{data(r.createdAt)}</span>
                      </td>
                      <td>{r.customer?.displayName || r.email || "—"}</td>
                      <td className="adm__cel-fraca">
                        {r.lineItems.nodes.map((l) => `${l.quantity}× ${l.title}`).join(", ")}
                      </td>
                      <td className="adm__col-num">{brl(r.totalPriceSet.shopMoney.amount)}</td>
                      <td className="adm__col-acao">
                        <div className="adm__acoes">
                          <button type="button" className="adm__btn-fino" onClick={() => setEditando(r.id)}>
                            Editar
                          </button>
                          <button type="button" className="adm__btn-fino" onClick={() => copiar(r.invoiceUrl)}>
                            Copiar link de pagamento
                          </button>
                          {r.email && (
                            <button
                              type="button"
                              className="adm__btn-fino"
                              disabled={ocupado}
                              onClick={() =>
                                acao(
                                  () =>
                                    mut(
                                      `mutation($id: ID!) { draftOrderInvoiceSend(id: $id) { draftOrder { id } userErrors { message } } }`,
                                      { id: r.id },
                                      "draftOrderInvoiceSend"
                                    ),
                                  `Link de pagamento enviado pra ${r.email}.`
                                )
                              }
                            >
                              Enviar por e-mail
                            </button>
                          )}
                          <button
                            type="button"
                            className="adm__btn-fino"
                            disabled={ocupado}
                            onClick={() => {
                              if (!window.confirm(`Marcar ${r.name} como pago (recebido por fora) e virar pedido?`)) return;
                              acao(
                                () =>
                                  mut(
                                    `mutation($id: ID!) { draftOrderComplete(id: $id) { draftOrder { id } userErrors { message } } }`,
                                    { id: r.id },
                                    "draftOrderComplete"
                                  ),
                                "Virou pedido pago — está em Pedidos."
                              );
                            }}
                          >
                            Recebi o pagamento
                          </button>
                          <button
                            type="button"
                            className="adm__btn-fino adm__btn-perigo"
                            disabled={ocupado}
                            onClick={() => {
                              if (!window.confirm(`Descartar ${r.name}?`)) return;
                              acao(
                                () =>
                                  mut(
                                    `mutation($in: DraftOrderDeleteInput!) { draftOrderDelete(input: $in) { deletedId userErrors { message } } }`,
                                    { in: { id: r.id } },
                                    "draftOrderDelete"
                                  ),
                                "Carrinho descartado."
                              );
                            }}
                          >
                            Descartar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </RoloScroll>
          )}
          <p className="adm__cel-fraca">
            Frete e descontos avançados: <a href={`${LOJA_ADMIN}/draft_orders`} target="_blank" rel="noreferrer">rascunhos na Shopify ↗</a>
          </p>
        </>
      )}
    </div>
  );
}

function EditorRascunho({ rascunho, ocupado, fechar, salvar }) {
  const [email, setEmail] = useState(rascunho?.email || "");
  const [nota, setNota] = useState(rascunho?.note2 || "");
  const [desconto, setDesconto] = useState("");
  const [linhas, setLinhas] = useState(
    () =>
      rascunho?.lineItems.nodes
        .filter((l) => l.variant)
        .map((l) => ({ variantId: l.variant.id, rotulo: `${l.title}${l.variantTitle ? ` — ${l.variantTitle}` : ""}`, qtd: l.quantity })) || []
  );
  const [busca, setBusca] = useState("");
  const [opcoes, setOpcoes] = useState([]);

  async function buscar(t) {
    setBusca(t);
    if (t.trim().length < 2) return setOpcoes([]);
    const d = await gql(
      `query($q: String) { productVariants(first: 15, query: $q) { nodes { id title price product { title } } } }`,
      { q: t }
    );
    setOpcoes(d.productVariants.nodes);
  }

  function enviar() {
    salvar(async () => {
      if (!linhas.length) throw new Error("Adicione pelo menos uma peça.");
      const input = {
        email: email || undefined,
        note: nota || undefined,
        lineItems: linhas.map((l) => ({ variantId: l.variantId, quantity: Number(l.qtd) || 1 })),
        ...(desconto
          ? { appliedDiscount: { value: Number(desconto), valueType: "PERCENTAGE", title: "Desconto da loja" } }
          : {}),
      };
      if (rascunho) {
        await mut(
          `mutation($id: ID!, $in: DraftOrderInput!) { draftOrderUpdate(id: $id, input: $in) { draftOrder { id } userErrors { message } } }`,
          { id: rascunho.id, in: input },
          "draftOrderUpdate"
        );
      } else {
        await mut(
          `mutation($in: DraftOrderInput!) { draftOrderCreate(input: $in) { draftOrder { id } userErrors { message } } }`,
          { in: input },
          "draftOrderCreate"
        );
      }
    }, rascunho ? "Carrinho atualizado." : "Carrinho criado — copie o link de pagamento e mande pro cliente.");
  }

  return (
    <section className="adm__painel adm__painel--destaque">
      <h2 className="adm__bloco-titulo">{rascunho ? `Editar ${rascunho.name}` : "Montar carrinho"}</h2>
      <ul className="adm__pecas">
        {linhas.map((l, i) => (
          <li key={l.variantId}>
            <span>
              <strong>{l.rotulo}</strong>
            </span>
            <input
              className="adm__qtd"
              type="number"
              min="1"
              value={l.qtd}
              onChange={(e) => setLinhas((ls) => ls.map((x, j) => (j === i ? { ...x, qtd: e.target.value } : x)))}
            />
            <button type="button" className="adm__x" onClick={() => setLinhas((ls) => ls.filter((_, j) => j !== i))}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="adm__add-item">
        <input placeholder="Adicionar peça: buscar produto…" value={busca} onChange={(e) => buscar(e.target.value)} />
        {opcoes.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              const o = opcoes.find((x) => x.id === e.target.value);
              if (!o) return;
              setLinhas((ls) =>
                ls.some((l) => l.variantId === o.id)
                  ? ls
                  : [...ls, { variantId: o.id, rotulo: `${o.product.title} — ${o.title} (${brl(o.price)})`, qtd: 1 }]
              );
              setBusca("");
              setOpcoes([]);
            }}
          >
            <option value="">Escolha a variante…</option>
            {opcoes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.product.title} — {o.title} ({brl(o.price)})
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="adm__form-grid">
        <label className="adm__campo">
          <span>E-mail do cliente</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="adm__campo">
          <span>Desconto (%)</span>
          <input type="number" min="0" max="90" value={desconto} onChange={(e) => setDesconto(e.target.value)} placeholder="0" />
        </label>
        <label className="adm__campo adm__campo--todo">
          <span>Observação</span>
          <input value={nota} onChange={(e) => setNota(e.target.value)} />
        </label>
      </div>
      <div className="adm__acoes">
        <button type="button" className="adm__btn" onClick={enviar} disabled={ocupado}>
          {rascunho ? "Salvar" : "Criar carrinho"}
        </button>
        <button type="button" className="adm__btn-fino" onClick={fechar}>
          Fechar
        </button>
      </div>
      {rascunho && <p className="adm__cel-fraca">Pedido em rascunho #{idNum(rascunho.id)}</p>}
    </section>
  );
}
