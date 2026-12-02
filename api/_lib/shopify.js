// Admin API da Shopify — SÓ no servidor.
//
// O token Admin vem do "client credentials grant" do app G-Nation Painel
// (Dev Dashboard): troca SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET por um
// token que vale 24h. Fica em cache na memória da função enquanto ela
// estiver quente; quando expira, pega outro. Nada disso chega ao navegador.
const DOMINIO = process.env.SHOPIFY_STORE_DOMAIN || "0bdcy6-nu.myshopify.com";
const VERSAO = process.env.SHOPIFY_ADMIN_API_VERSION || "2025-10";

let cache = { token: null, expira: 0 };

async function token() {
  if (cache.token && Date.now() < cache.expira) return cache.token;
  const id = process.env.SHOPIFY_CLIENT_ID;
  const segredo = process.env.SHOPIFY_CLIENT_SECRET;
  if (!id || !segredo) throw new Error("SHOPIFY_CLIENT_ID/SHOPIFY_CLIENT_SECRET ausentes");
  const r = await fetch(`https://${DOMINIO}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: segredo }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error(`Shopify recusou o token (${r.status})`);
  // margem de 5 min antes de expirar de verdade
  cache = { token: d.access_token, expira: Date.now() + ((d.expires_in || 86400) - 300) * 1000 };
  return cache.token;
}

export async function adminGraphql(query, variables) {
  const t = await token();
  const r = await fetch(`https://${DOMINIO}/admin/api/${VERSAO}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": t },
    body: JSON.stringify({ query, variables: variables || {} }),
  });
  if (r.status === 401) cache = { token: null, expira: 0 };
  const d = await r.json().catch(() => ({ errors: [{ message: `Shopify ${r.status}` }] }));
  return { status: r.status, body: d };
}
