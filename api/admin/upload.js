import { autenticado } from "../_lib/sessao.js";
import { adminGraphql } from "../_lib/shopify.js";

// Upload de imagem pro painel: o navegador manda o arquivo cru (até ~4 MB,
// limite de corpo da Vercel) e aqui ele sobe pro armazenamento da Shopify
// via staged upload. Devolve o `resourceUrl`, que o painel usa como
// `originalSource` (foto de produto) ou em `fileCreate` (banners do site).
async function lerCorpo(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  const partes = [];
  for await (const c of req) partes.push(c);
  return Buffer.concat(partes);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  if (!autenticado(req)) return res.status(401).json({ erro: "Sessão expirada." });

  const nome = String(req.query.nome || "imagem.jpg").replace(/[^\w.-]/g, "_").slice(0, 80);
  const tipo = String(req.query.tipo || "image/jpeg");
  if (!/^image\/(jpeg|png|webp|gif)$/.test(tipo)) return res.status(400).json({ erro: "Formato não suportado (use JPG, PNG, WEBP ou GIF)." });

  try {
    const arquivo = await lerCorpo(req);
    if (!arquivo.length) return res.status(400).json({ erro: "Arquivo vazio." });

    const { body } = await adminGraphql(
      `mutation($input:[StagedUploadInput!]!){stagedUploadsCreate(input:$input){stagedTargets{url resourceUrl parameters{name value}} userErrors{message}}}`,
      { input: [{ resource: "IMAGE", filename: nome, mimeType: tipo, httpMethod: "POST", fileSize: String(arquivo.length) }] }
    );
    const alvo = body?.data?.stagedUploadsCreate?.stagedTargets?.[0];
    const erro = body?.data?.stagedUploadsCreate?.userErrors?.[0]?.message || body?.errors?.[0]?.message;
    if (!alvo) return res.status(502).json({ erro: erro || "Shopify não liberou o upload." });

    const form = new FormData();
    for (const p of alvo.parameters) form.append(p.name, p.value);
    form.append("file", new Blob([arquivo], { type: tipo }), nome);
    const up = await fetch(alvo.url, { method: "POST", body: form });
    if (!up.ok) return res.status(502).json({ erro: `Falha ao enviar o arquivo (${up.status}).` });

    return res.status(200).json({ resourceUrl: alvo.resourceUrl });
  } catch (e) {
    return res.status(502).json({ erro: e.message });
  }
}
