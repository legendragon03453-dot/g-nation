import { autenticado, criarCookie, apagarCookie, iguais } from "../_lib/sessao.js";

// GET    → { ok } se a sessão do painel é válida
// POST   → { senha } — entra (cookie de 7 dias)
// DELETE → sai
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") return res.status(200).json({ ok: autenticado(req) });

  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", apagarCookie());
    return res.status(200).json({ ok: false });
  }

  if (req.method === "POST") {
    const esperada = process.env.ADMIN_PASSWORD;
    if (!esperada) return res.status(500).json({ erro: "ADMIN_PASSWORD não configurada na Vercel." });
    const senha = (req.body && req.body.senha) || "";
    if (!senha || !iguais(senha, esperada)) {
      // atraso fixo: força bruta fica cara
      await new Promise((r) => setTimeout(r, 800));
      return res.status(401).json({ erro: "Senha incorreta." });
    }
    res.setHeader("Set-Cookie", criarCookie());
    return res.status(200).json({ ok: true });
  }

  res.setHeader("Allow", "GET, POST, DELETE");
  return res.status(405).end();
}
