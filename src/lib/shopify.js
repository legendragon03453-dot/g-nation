// Shopify — lado do site (Storefront API, o mesmo motor do Hydrogen).
//
// A Shopify é a fonte única da loja: produtos, preços, estoque, fotos,
// banners/textos do site (metaobjects) e o checkout. O que muda no admin
// da Shopify ou no nosso /admin aparece aqui na próxima visita.
//
// O token do Storefront é PÚBLICO por design: só lê a vitrine e cria
// carrinho. Nada de pedido, cliente ou edição passa por aqui — isso é a
// Admin API, que só existe no servidor (api/admin/*).
import { RECORTES } from "../data/recortes";

const DOMINIO = import.meta.env.VITE_SHOPIFY_DOMAIN;
const TOKEN = import.meta.env.VITE_SHOPIFY_STOREFRONT_TOKEN;
const VERSAO = import.meta.env.VITE_SHOPIFY_API_VERSION || "2025-10";

// "Minha conta" é a área de cliente da própria Shopify (novas contas de
// cliente): login por código no e-mail, pedidos, endereços, rastreio.
export const URL_CONTA =
  import.meta.env.VITE_SHOPIFY_ACCOUNT_URL || "https://shopify.com/77530529982/account";

export function shopifyConfigurado() {
  return Boolean(DOMINIO && TOKEN);
}

export async function storefront(query, variables) {
  const resp = await fetch(`https://${DOMINIO}/api/${VERSAO}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": TOKEN,
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!resp.ok) throw new Error(`Shopify ${resp.status}`);
  const d = await resp.json();
  if (d.errors?.length) throw new Error(d.errors.map((e) => e.message).join("; "));
  return d.data;
}

// ---------------------------------------------------------------- catálogo

const Q_PRODUTOS = `
query Produtos($c: String) {
  products(first: 100, after: $c, sortKey: CREATED_AT) {
    pageInfo { hasNextPage endCursor }
    nodes {
      id handle title productType tags description availableForSale
      featuredImage { url altText }
      images(first: 12) { nodes { url altText } }
      options { name optionValues { name } }
      variants(first: 100) {
        nodes {
          id title availableForSale
          price { amount }
          compareAtPrice { amount }
          selectedOptions { name value }
          image { url }
        }
      }
    }
  }
}`;

// Fotos de packshot vêm da Shopify com fundo branco, e o site é preto.
// Quando existe a versão recortada (scripts/recortar-fundo.py), o site usa
// ela; foto nova sem recorte cai na original da Shopify.
function semFundo(url) {
  if (!url) return url;
  const nome = url.split("?")[0].split("/").pop().replace(/\.[^.]+$/, "");
  return RECORTES.has(nome) ? `/assets/recortes/${nome}.webp` : url;
}

export const brl = (n) =>
  Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Traduz o produto da Shopify pro formato que a vitrine já usava
// (slug/title/price/img/materials/sizes) — assim os componentes não
// precisaram ser reescritos, só a fonte mudou.
function traduzir(p) {
  const variantes = p.variants.nodes.map((v) => ({
    id: v.id,
    titulo: v.title,
    disponivel: v.availableForSale,
    preco: Number(v.price.amount),
    precoCheio: v.compareAtPrice ? Number(v.compareAtPrice.amount) : null,
    opcoes: Object.fromEntries(v.selectedOptions.map((o) => [o.name, o.value])),
    img: semFundo(v.image?.url) || null,
  }));
  // Opção "Title" com valor "Default Title" = produto sem variação.
  const opcoes = p.options
    .filter((o) => !(o.name === "Title" && o.optionValues.length === 1))
    .map((o) => ({ nome: o.name, valores: o.optionValues.map((v) => v.name) }));

  const base = variantes.find((v) => v.disponivel) || variantes[0];
  const preco = base ? base.preco : 0;
  const precoCheio = base?.precoCheio && base.precoCheio > preco ? base.precoCheio : null;
  const tags = p.tags.map((t) => t.toLowerCase());
  const porNome = (re) => opcoes.find((o) => re.test(o.nome));

  return {
    id: p.id,
    slug: p.handle,
    title: p.title,
    category: p.productType,
    tags,
    priceValue: preco,
    price: brl(preco),
    priceFull: precoCheio ? brl(precoCheio) : null,
    img: semFundo(p.featuredImage?.url) || variantes.find((v) => v.img)?.img || "",
    imagens: p.images.nodes.map((i) => semFundo(i.url)),
    description: p.description,
    disponivel: p.availableForSale,
    destaque: tags.includes("destaque"),
    confira: tags.includes("confira"),
    opcoes,
    // filtros da vitrine: "material" = cor/acabamento, "tamanho" = medida
    materials: porNome(/cor|material|acabamento|banho/i)?.valores || [],
    sizes: porNome(/tamanho|medida|aro|comprimento/i)?.valores || [],
    variantes,
  };
}

export async function carregarCatalogo() {
  const todos = [];
  let c = null;
  do {
    const d = await storefront(Q_PRODUTOS, { c });
    todos.push(...d.products.nodes.map(traduzir));
    c = d.products.pageInfo.hasNextPage ? d.products.pageInfo.endCursor : null;
  } while (c);
  return todos;
}

// ---------------------------------------------------------- conteúdo do site

const Q_SITE = `
{
  site: metaobject(handle: { type: "gnation_site", handle: "principal" }) {
    fields {
      key value
      reference {
        ... on MediaImage { image { url } }
        ... on Product { handle }
      }
      references(first: 12) { nodes { ... on MediaImage { image { url } } } }
    }
  }
  depoimentos: metaobjects(type: "gnation_depoimento", first: 20) {
    nodes { id fields { key value } }
  }
}`;

export async function carregarSite() {
  const d = await storefront(Q_SITE);
  const site = {};
  for (const f of d.site?.fields || []) {
    if (f.value == null || f.value === "") continue;
    if (f.reference?.image) site[f.key] = f.reference.image.url;
    else if (f.reference?.handle) site[f.key] = f.reference.handle;
    else if (f.references) site[f.key] = f.references.nodes.map((n) => n.image?.url).filter(Boolean);
    else if (f.value.startsWith("[")) {
      try {
        site[f.key] = JSON.parse(f.value);
      } catch {
        site[f.key] = f.value;
      }
    } else if (f.value === "true" || f.value === "false") site[f.key] = f.value === "true";
    else site[f.key] = f.value;
  }
  const depoimentos = (d.depoimentos?.nodes || [])
    .map((n) => {
      const o = Object.fromEntries(n.fields.map((f) => [f.key, f.value]));
      return { id: n.id, nome: o.nome, origem: o.origem, texto: o.texto, nota: Number(o.nota) || 5, ordem: Number(o.ordem) || 0 };
    })
    .filter((x) => x.nome && x.texto)
    .sort((a, b) => a.ordem - b.ordem);
  return { site, depoimentos };
}

// ---------------------------------------------------------------- checkout

// Monta o carrinho na Shopify e devolve a URL do checkout da Shopify
// (pagamento, frete, cupom, PIX/cartão — tudo lá, com a marca da loja).
export async function criarCheckout(itens) {
  const lines = itens
    .filter((i) => i.variantId)
    .map((i) => ({ merchandiseId: i.variantId, quantity: i.qtd }));
  if (!lines.length) throw new Error("Sacola vazia.");
  const d = await storefront(
    `mutation($input: CartInput!) {
      cartCreate(input: $input) {
        cart { checkoutUrl }
        userErrors { message }
      }
    }`,
    { input: { lines, attributes: [{ key: "origem", value: "site gnation" }] } }
  );
  const erros = d.cartCreate.userErrors;
  if (erros.length) throw new Error(erros.map((e) => e.message).join("; "));
  return d.cartCreate.cart.checkoutUrl;
}
