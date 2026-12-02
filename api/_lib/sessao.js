import crypto from "node:crypto";

// Sessão do painel: cookie HttpOnly assinado com HMAC. O conteúdo é só a
// data de expiração; quem não tem o ADMIN_SESSION_SECRET não consegue
// fabricar um cookie válido.
const NOME = "gn_adm";
const DURACAO_S = 60 * 60 * 24 * 7; // 7 dias

function segredo() {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("ADMIN_SESSION_SECRET ausente");
  return s;
}

function assinar(v) {
  return crypto.createHmac("sha256", segredo()).update(v).digest("base64url");
}

export function iguais(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function criarCookie() {
  const exp = String(Math.floor(Date.now() / 1000) + DURACAO_S);
  return `${NOME}=${exp}.${assinar(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DURACAO_S}`;
}

export function apagarCookie() {
  return `${NOME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export function autenticado(req) {
  const bruto = req.headers.cookie || "";
  const par = bruto.split(/;\s*/).find((c) => c.startsWith(`${NOME}=`));
  if (!par) return false;
  const [exp, sig] = par.slice(NOME.length + 1).split(".");
  if (!exp || !sig) return false;
  if (Number(exp) * 1000 < Date.now()) return false;
  try {
    return iguais(sig, assinar(exp));
  } catch {
    return false;
  }
}
