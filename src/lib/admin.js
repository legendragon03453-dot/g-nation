// Cliente do painel /admin → nossas funções da Vercel (api/admin/*),
// que falam com a Admin API da Shopify. O token Admin nunca chega aqui.

export class SessaoExpirada extends Error {}

export async function gql(query, variables) {
  const r = await fetch("/api/admin/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ query, variables }),
  });
  if (r.status === 401) {
    window.dispatchEvent(new Event("gn-admin-sair"));
    throw new SessaoExpirada("Sessão expirada. Entre de novo.");
  }
  const d = await r.json().catch(() => ({}));
  if (d.errors?.length) throw new Error(d.errors.map((e) => e.message).join("; "));
  return d.data;
}

// Executa uma mutation e transforma userErrors em exceção — a tela só
// precisa de um try/catch.
export async function mut(query, variables, campo) {
  const d = await gql(query, variables);
  const r = d[campo];
  const erros = r?.userErrors || [];
  if (erros.length) throw new Error(erros.map((e) => e.message).join("; "));
  return r;
}

export async function sessao(acao, senha) {
  const r = await fetch("/api/admin/sessao", {
    method: acao === "entrar" ? "POST" : acao === "sair" ? "DELETE" : "GET",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: acao === "entrar" ? JSON.stringify({ senha }) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Não foi possível entrar.");
  return !!d.ok;
}

// Sobe uma imagem pro armazenamento da Shopify e devolve o resourceUrl.
export async function subirImagem(arquivo) {
  if (!arquivo.type.startsWith("image/")) throw new Error("Envie uma imagem (JPG, PNG ou WEBP).");
  if (arquivo.size > 4 * 1024 * 1024) throw new Error("Imagem muito grande (máx 4 MB). Comprima antes.");
  const q = new URLSearchParams({ nome: arquivo.name, tipo: arquivo.type });
  const r = await fetch(`/api/admin/upload?${q}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    credentials: "same-origin",
    body: arquivo,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Falha no upload.");
  return d.resourceUrl;
}

// Sobe a imagem e registra em Arquivos da Shopify; devolve o id
// (MediaImage) pra usar em campos de conteúdo e a URL pra prévia.
export async function subirArquivo(arquivo) {
  const resourceUrl = await subirImagem(arquivo);
  const r = await mut(
    `mutation($f:[FileCreateInput!]!){fileCreate(files:$f){files{id ... on MediaImage{image{url}}} userErrors{message}}}`,
    { f: [{ originalSource: resourceUrl, contentType: "IMAGE", alt: arquivo.name }] },
    "fileCreate"
  );
  const f = r.files[0];
  // a Shopify processa a imagem de forma assíncrona; espera a URL final
  for (let i = 0; i < 10 && !f.image?.url; i++) {
    await new Promise((ok) => setTimeout(ok, 800));
    const d = await gql(`query($id:ID!){node(id:$id){... on MediaImage{image{url}}}}`, { id: f.id });
    if (d.node?.image?.url) f.image = d.node.image;
  }
  return { id: f.id, url: f.image?.url || "" };
}

export const brl = (n) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const data = (iso, comHora = false) =>
  iso
    ? new Date(iso).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
        ...(comHora ? { hour: "2-digit", minute: "2-digit" } : {}),
      })
    : "—";

export const idNum = (gid) => String(gid || "").split("/").pop().split("?")[0];

export const LOJA_ADMIN = "https://admin.shopify.com/store/0bdcy6-nu";
