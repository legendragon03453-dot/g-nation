import { autenticado } from "../_lib/sessao.js";
import { adminGraphql } from "../_lib/shopify.js";

// Proxy da Admin GraphQL da Shopify pro painel. O dono da loja, logado,
// pode fazer pelo painel o mesmo que faz no admin da Shopify — por isso o
// proxy não filtra operação: a barreira é a sessão.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  if (!autenticado(req)) return res.status(401).json({ errors: [{ message: "Sessão expirada. Entre de novo." }] });
  const { query, variables } = req.body || {};
  if (!query) return res.status(400).json({ errors: [{ message: "query ausente" }] });
  try {
    const { status, body } = await adminGraphql(query, variables);
    return res.status(status === 200 ? 200 : 502).json(body);
  } catch (e) {
    return res.status(502).json({ errors: [{ message: e.message }] });
  }
}
