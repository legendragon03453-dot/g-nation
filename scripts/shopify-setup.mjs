// Prepara a loja Shopify pro site G-Nation (idempotente — pode rodar de novo).
//  1. Cria os tipos de conteúdo do site (metaobjects) com leitura pública
//     no Storefront: "gnation_site" (banners, textos, contatos, música) e
//     "gnation_depoimento".
//  2. Publica todos os produtos nos canais headless (o site lê por eles).
//     Publicar em canal NÃO muda o status: rascunho continua rascunho.
//
// Uso: node --env-file=.env.local scripts/shopify-setup.mjs
const DOM = process.env.SHOPIFY_STORE_DOMAIN;
const r0 = await fetch(`https://${DOM}/admin/oauth/access_token`, {
  method: "POST",
  body: new URLSearchParams({
    grant_type: "client_credentials",
    client_id: process.env.SHOPIFY_CLIENT_ID,
    client_secret: process.env.SHOPIFY_CLIENT_SECRET,
  }),
});
const TOKEN = (await r0.json()).access_token;

async function gql(query, variables = {}) {
  const r = await fetch(`https://${DOM}/admin/api/2025-10/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": TOKEN },
    body: JSON.stringify({ query, variables }),
  });
  const d = await r.json();
  if (d.errors) throw new Error(JSON.stringify(d.errors));
  return d.data;
}

const f = (key, name, type, extra = {}) => ({ key, name, type, ...extra });

const TIPOS = [
  {
    type: "gnation_site",
    name: "Site G-Nation",
    description: "Banners, imagens e textos do site gnation (editável no painel /admin → Site).",
    displayNameKey: "nome",
    fieldDefinitions: [
      f("nome", "Nome", "single_line_text_field"),
      f("aviso_topo", "Aviso no topo", "single_line_text_field"),
      f("hero_video_url", "Hero — vídeo (URL .mp4)", "url"),
      f("hero_poster", "Hero — imagem de capa do vídeo", "file_reference"),
      f("hero_peca_1", "Hero — peça do 1º capítulo", "product_reference"),
      f("hero_peca_2", "Hero — peça do 2º capítulo", "product_reference"),
      f("cortina_esquerda", "Cortina — fotos da esquerda", "list.file_reference"),
      f("cortina_direita", "Cortina — fotos da direita", "list.file_reference"),
      f("banner_1", "Banner duplo — foto 1", "file_reference"),
      f("banner_2", "Banner duplo — foto 2", "file_reference"),
      f("banner_link", "Banner duplo — link", "single_line_text_field"),
      f("fita_itens", "Fita — palavras que correm", "list.single_line_text_field"),
      f("frete_titulo", "Produto — título do frete", "single_line_text_field"),
      f("frete_texto", "Produto — texto do frete", "single_line_text_field"),
      f("sobre_marca", "Rodapé — texto da marca", "multi_line_text_field"),
      f("email_contato", "Contato — e-mail", "single_line_text_field"),
      f("horario", "Contato — horário", "single_line_text_field"),
      f("whatsapp", "Contato — WhatsApp (só números, com DDI)", "single_line_text_field"),
      f("instagram_url", "Instagram (URL)", "url"),
      f("tiktok_url", "TikTok (URL)", "url"),
      f("musica_ativa", "Música do site ligada", "boolean"),
      f("musica_url", "Música (URL .mp3)", "url"),
    ],
  },
  {
    type: "gnation_depoimento",
    name: "Depoimento G-Nation",
    description: "Depoimentos de clientes da home do site.",
    displayNameKey: "nome",
    capabilities: { publishable: { enabled: true } },
    fieldDefinitions: [
      f("nome", "Nome", "single_line_text_field", { required: true }),
      f("origem", "Cidade / origem", "single_line_text_field"),
      f("texto", "Depoimento", "multi_line_text_field", { required: true }),
      f("nota", "Nota (1 a 5)", "number_integer", {
        validations: [
          { name: "min", value: "1" },
          { name: "max", value: "5" },
        ],
      }),
      f("ordem", "Ordem", "number_integer"),
    ],
  },
];

const existentes = await gql(`{metaobjectDefinitions(first:50){nodes{id type}}}`);
for (const t of TIPOS) {
  if (existentes.metaobjectDefinitions.nodes.some((n) => n.type === t.type)) {
    console.log("já existe:", t.type);
    continue;
  }
  const d = await gql(
    `mutation($d:MetaobjectDefinitionCreateInput!){metaobjectDefinitionCreate(definition:$d){metaobjectDefinition{id type} userErrors{field message}}}`,
    { d: { ...t, access: { storefront: "PUBLIC_READ" } } }
  );
  console.log("criado:", t.type, JSON.stringify(d.metaobjectDefinitionCreate.userErrors));
}

// Entrada única do site (handle "principal"), criada vazia se não existir —
// campo vazio = o site usa a imagem/texto original.
const site = await gql(`{metaobjectByHandle(handle:{type:"gnation_site",handle:"principal"}){id}}`);
if (!site.metaobjectByHandle) {
  const d = await gql(
    `mutation($h:MetaobjectHandleInput!,$m:MetaobjectUpsertInput!){metaobjectUpsert(handle:$h,metaobject:$m){metaobject{id} userErrors{message}}}`,
    { h: { type: "gnation_site", handle: "principal" }, m: { fields: [{ key: "nome", value: "Site principal" }] } }
  );
  console.log("entrada do site:", JSON.stringify(d.metaobjectUpsert));
}

// Publica todos os produtos em todos os canais, menos o PDV.
const pubs = (await gql(`{publications(first:20){nodes{id name}}}`)).publications.nodes.filter(
  (p) => p.name !== "Point of Sale"
);
let cursor = null;
let n = 0;
do {
  const d = await gql(
    `query($c:String){products(first:100,after:$c){pageInfo{hasNextPage endCursor} nodes{id}}}`,
    { c: cursor }
  );
  for (const p of d.products.nodes) {
    const r = await gql(
      `mutation($id:ID!,$in:[PublicationInput!]!){publishablePublish(id:$id,input:$in){userErrors{message}}}`,
      { id: p.id, in: pubs.map((x) => ({ publicationId: x.id })) }
    );
    const e = r.publishablePublish.userErrors;
    if (e.length) console.log(p.id, JSON.stringify(e));
    n++;
  }
  cursor = d.products.pageInfo.hasNextPage ? d.products.pageInfo.endCursor : null;
} while (cursor);
console.log(`produtos publicados em ${pubs.map((p) => p.name).join(", ")}: ${n}`);
