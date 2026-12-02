import { useEffect, useState } from "react";
import { gql, LOJA_ADMIN } from "../../lib/admin";

// CONFIGURAÇÕES — estado da integração e atalhos pras configurações que
// moram na Shopify (pagamento, frete, checkout, domínio, e-mails).
const Q = `
{
  shop {
    name email contactEmail currencyCode myshopifyDomain
    plan { displayName }
    primaryDomain { url }
    customerAccountsV2 { url }
  }
  currentAppInstallation { accessScopes { handle } }
  publications(first: 20) { nodes { name } }
  locations(first: 5) { nodes { name address { city provinceCode } } }
}`;

const ATALHOS = [
  ["Pagamentos (PIX, cartão, Mercado Pago…)", "/settings/payments"],
  ["Frete e entrega", "/settings/shipping"],
  ["Checkout — visual, logo e cores", "/settings/checkout/editor"],
  ["Checkout — campos e regras", "/settings/checkout"],
  ["E-mails pro cliente (notificações)", "/settings/notifications"],
  ["Contas de cliente", "/settings/customer_accounts"],
  ["Domínios", "/settings/domains"],
  ["Políticas (troca, privacidade)", "/settings/legal"],
  ["Impostos", "/settings/taxes"],
  ["Usuários e permissões", "/settings/account"],
];

export default function AdminConfiguracoes() {
  const [d, setD] = useState(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    gql(Q).then(setD).catch((e) => setErro(e.message));
  }, []);

  return (
    <div className="adm__pagina">
      <header className="adm__cabeca">
        <p className="adm__ola">Loja e integração</p>
        <h1 className="adm__titulo">Configurações</h1>
      </header>

      {erro && <p className="adm__erro">{erro}</p>}
      {!d && !erro && <p className="adm__vazio-txt">Carregando…</p>}

      {d && (
        <div className="adm__ficha">
          <section className="adm__painel">
            <h2 className="adm__bloco-titulo">Loja</h2>
            <dl className="adm__contas">
              <dt>Nome</dt>
              <dd>{d.shop.name}</dd>
              <dt>Plano</dt>
              <dd>{d.shop.plan.displayName}</dd>
              <dt>Moeda</dt>
              <dd>{d.shop.currencyCode}</dd>
              <dt>Domínio Shopify</dt>
              <dd>{d.shop.myshopifyDomain}</dd>
              <dt>E-mail da loja</dt>
              <dd>{d.shop.contactEmail || d.shop.email}</dd>
              <dt>Estoque em</dt>
              <dd>{d.locations.nodes.map((l) => `${l.name} (${l.address.city || "—"})`).join(", ")}</dd>
              <dt>Área do cliente</dt>
              <dd>
                <a href={d.shop.customerAccountsV2?.url} target="_blank" rel="noreferrer">
                  abrir ↗
                </a>
              </dd>
            </dl>

            <h2 className="adm__bloco-titulo">Integração site ↔ Shopify</h2>
            <p className="adm__ok">Conectado — app “G-Nation Painel” com {d.currentAppInstallation.accessScopes.length} permissões.</p>
            <p className="adm__cel-fraca">
              Canais onde os produtos são publicados: {d.publications.nodes.map((p) => p.name).join(", ")}. O site lê pela
              Storefront API (canal headless) e o checkout é o da Shopify.
            </p>
          </section>

          <section className="adm__painel">
            <h2 className="adm__bloco-titulo">Configurações na Shopify</h2>
            <ul className="adm__atalhos">
              {ATALHOS.map(([rot, caminho]) => (
                <li key={caminho}>
                  <a href={`${LOJA_ADMIN}${caminho}`} target="_blank" rel="noreferrer">
                    {rot} <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
