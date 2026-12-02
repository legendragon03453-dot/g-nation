import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { gql, brl, data, idNum } from "../../lib/admin";
import { StatusPedido } from "./StatusBadge";
import RoloScroll from "../RoloScroll";

// Visão geral — números lidos ao vivo da Shopify a cada abertura.
const Q = `
query Painel($desde: String!) {
  recentes: orders(first: 8, sortKey: CREATED_AT, reverse: true) {
    nodes {
      id name createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus
      totalPriceSet { shopMoney { amount } }
      customer { displayName }
    }
  }
  periodo: orders(first: 250, query: $desde) {
    nodes { createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount } } }
  }
  aVender: productsCount(query: "status:active") { count }
  rascunhos: productsCount(query: "status:draft") { count }
  clientes: customersCount { count }
  carrinhos: abandonedCheckoutsCount { count }
  estoqueBaixo: productVariants(first: 50, query: "inventory_quantity:<=2 AND product_status:active") {
    nodes { id }
  }
}`;

export default function AdminDashboard() {
  const [d, setD] = useState(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const ini = new Date();
    ini.setDate(1);
    ini.setMonth(ini.getMonth() - 1);
    gql(Q, { desde: `created_at:>=${ini.toISOString().slice(0, 10)}` })
      .then(setD)
      .catch((e) => setErro(e.message));
  }, []);

  let m = null;
  if (d) {
    const hoje = new Date().toDateString();
    const agora = new Date();
    const valido = d.periodo.nodes.filter((o) => !o.cancelledAt);
    const valor = (o) => Number(o.totalPriceSet.shopMoney.amount);
    const doMes = (o, delta) => {
      const t = new Date(o.createdAt);
      const ref = new Date(agora.getFullYear(), agora.getMonth() + delta, 1);
      return t.getMonth() === ref.getMonth() && t.getFullYear() === ref.getFullYear();
    };
    m = {
      hoje: valido.filter((o) => new Date(o.createdAt).toDateString() === hoje).reduce((s, o) => s + valor(o), 0),
      mes: valido.filter((o) => doMes(o, 0)).reduce((s, o) => s + valor(o), 0),
      mesPassado: valido.filter((o) => doMes(o, -1)).reduce((s, o) => s + valor(o), 0),
      pedidosMes: valido.filter((o) => doMes(o, 0)).length,
      aEnviar: valido.filter((o) => o.displayFulfillmentStatus === "UNFULFILLED" && o.displayFinancialStatus === "PAID").length,
    };
  }

  const cartoes = m
    ? [
        { rotulo: "Vendas hoje", valor: brl(m.hoje) },
        {
          rotulo: "Receita do mês",
          valor: brl(m.mes),
          nota: m.mesPassado ? `mês passado: ${brl(m.mesPassado)}` : `${m.pedidosMes} pedidos`,
        },
        { rotulo: "Pagos a enviar", valor: String(m.aEnviar), nota: "pedidos esperando despacho", link: "/admin/pedidos" },
        { rotulo: "Carrinhos abandonados", valor: String(d.carrinhos.count), nota: "checkouts não concluídos", link: "/admin/carrinhos" },
        { rotulo: "Produtos à venda", valor: String(d.aVender.count), nota: `${d.rascunhos.count} em rascunho`, link: "/admin/produtos" },
        { rotulo: "Clientes", valor: String(d.clientes.count), link: "/admin/clientes" },
      ]
    : [];

  return (
    <div className="adm__pagina">
      <header className="adm__cabeca">
        <p className="adm__ola">Ao vivo da Shopify</p>
        <h1 className="adm__titulo">Dashboard visão geral</h1>
      </header>

      {erro && <p className="adm__erro">{erro}</p>}

      <div className="adm__cards">
        {(m ? cartoes : [1, 2, 3, 4]).map((c, i) =>
          m ? (
            <article className="adm__card" key={c.rotulo}>
              <p className="adm__card-rotulo">{c.rotulo}</p>
              <p className="adm__card-valor">{c.valor}</p>
              <p className="adm__card-pe">
                <span className="adm__card-nota">
                  {c.link ? <Link to={c.link}>{c.nota || "Ver"}</Link> : c.nota}
                </span>
              </p>
            </article>
          ) : (
            <article className="adm__card is-carregando" key={i} aria-hidden="true">
              <span />
              <span />
            </article>
          )
        )}
      </div>

      {d && d.rascunhos.count > 0 && d.aVender.count === 0 && (
        <p className="adm__alerta">
          Todos os {d.rascunhos.count} produtos estão em <strong>rascunho</strong> — o site não mostra
          rascunho. Ajuste preço e estoque e ative em <Link to="/admin/produtos">Produtos</Link>.
        </p>
      )}
      {d?.estoqueBaixo.nodes.length > 0 && (
        <p className="adm__alerta">
          {d.estoqueBaixo.nodes.length} variações à venda com estoque baixo (2 ou menos).{" "}
          <Link to="/admin/produtos">Ver produtos</Link>
        </p>
      )}

      <section className="adm__bloco">
        <div className="adm__bloco-topo">
          <h2 className="adm__bloco-titulo">Pedidos recentes</h2>
          <Link className="adm__btn-fino" to="/admin/pedidos">
            Ver tudo
          </Link>
        </div>

        {!d ? null : d.recentes.nodes.length === 0 ? (
          <p className="adm__vazio-txt">
            Nenhum pedido ainda. Quando a primeira compra entrar (site ou Shopify), ela aparece aqui.
          </p>
        ) : (
          <RoloScroll className="adm__tabela-rolo">
            <table className="adm__tabela">
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Cliente</th>
                  <th>Data</th>
                  <th className="adm__col-num">Valor</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {d.recentes.nodes.map((p) => (
                  <tr key={p.id}>
                    <td className="adm__cel-id">
                      <Link to={`/admin/pedidos/${idNum(p.id)}`}>{p.name}</Link>
                    </td>
                    <td>{p.customer?.displayName || "—"}</td>
                    <td className="adm__cel-fraca">{data(p.createdAt)}</td>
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
      </section>
    </div>
  );
}
