import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import Wordmark from "../Wordmark";
import AuthShell from "../AuthShell";
import { sessao, LOJA_ADMIN } from "../../lib/admin";
import "./admin.css";

// Casca do painel — node 27:545 do Figma ("painel-admin"): sidebar preta
// de 320px à esquerda com a marca em cima, navegação no meio e o cartão
// de quem está logado embaixo; conteúdo à direita sobre fundo preto.
//
// A sidebar é a mesma em todas as seções, então ela vive aqui e cada
// tela entra pelo <Outlet/>. Assim "Pedidos" e "Dashboard" não são duas
// páginas parecidas, são a mesma casca com outro miolo — a mesma decisão
// que o AuthShell tomou pro login e o criar-conta.
const SECOES = [
  { para: "/admin", fim: true, rotulo: "Dashboard", icone: "grid" },
  { para: "/admin/produtos", rotulo: "Produtos", icone: "cubo" },
  { para: "/admin/pedidos", rotulo: "Pedidos", icone: "sacola" },
  { para: "/admin/carrinhos", rotulo: "Carrinhos", icone: "carrinho" },
  { para: "/admin/clientes", rotulo: "Clientes", icone: "pessoas" },
  { para: "/admin/cupons", rotulo: "Cupons", icone: "porcento" },
  { para: "/admin/site", rotulo: "Site", icone: "imagem" },
  { para: "/admin/configuracoes", rotulo: "Configurações", icone: "engrenagem" },
];

// Ícones desenhados aqui em vez de importados: o frame do Figma usa
// pictogramas de traço fino de 20px, e cada um é uma forma simples. Puxar
// uma biblioteca inteira de ícones pra seis glifos pesaria mais no bundle
// do que o painel todo.
function Icone({ nome }) {
  const comum = {
    width: 20,
    height: 20,
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };
  switch (nome) {
    case "grid":
      return (
        <svg {...comum}>
          <rect x="2.5" y="2.5" width="6" height="6" rx="1" />
          <rect x="11.5" y="2.5" width="6" height="6" rx="1" />
          <rect x="2.5" y="11.5" width="6" height="6" rx="1" />
          <rect x="11.5" y="11.5" width="6" height="6" rx="1" />
        </svg>
      );
    case "cubo":
      return (
        <svg {...comum}>
          <path d="M10 2.5 17 6v8l-7 3.5L3 14V6l7-3.5Z" />
          <path d="M3 6l7 3.5L17 6M10 9.5v8" />
        </svg>
      );
    case "sacola":
      return (
        <svg {...comum}>
          <path d="M3.5 6.5h13v10a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-10Z" />
          <path d="M7 6.5V5a3 3 0 0 1 6 0v1.5" />
        </svg>
      );
    case "pessoas":
      return (
        <svg {...comum}>
          <circle cx="7.5" cy="7" r="2.75" />
          <path d="M2.5 17c0-2.5 2.2-4.5 5-4.5s5 2 5 4.5" />
          <path d="M13.5 5.5a2.75 2.75 0 0 1 0 5.5M14.5 12.8c1.9.5 3 2.2 3 4.2" />
        </svg>
      );
    case "porcento":
      return (
        <svg {...comum}>
          <path d="M15.5 4.5 4.5 15.5" />
          <circle cx="6.5" cy="6.5" r="2" />
          <circle cx="13.5" cy="13.5" r="2" />
        </svg>
      );
    case "carrinho":
      return (
        <svg {...comum}>
          <path d="M2.5 3.5h2l2 9.5h9l1.5-7H6" />
          <circle cx="8" cy="16" r="1.25" />
          <circle cx="14.5" cy="16" r="1.25" />
        </svg>
      );
    case "imagem":
      return (
        <svg {...comum}>
          <rect x="2.5" y="3.5" width="15" height="13" rx="1.5" />
          <circle cx="7" cy="8" r="1.5" />
          <path d="m3 15 4.5-4.5 3 3 2.5-2.5 4.5 4.5" />
        </svg>
      );
    case "aspas":
      return (
        <svg {...comum}>
          <path d="M7.5 6.5H4.5v4h3l-1 3M15.5 6.5h-3v4h3l-1 3" />
        </svg>
      );
    default:
      return (
        <svg {...comum}>
          <circle cx="10" cy="10" r="2.75" />
          <path d="M10 2.5v2M10 15.5v2M17.5 10h-2M4.5 10h-2M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4M15.3 15.3l-1.4-1.4M6.1 6.1 4.7 4.7" />
        </svg>
      );
  }
}

function Entrar({ onEntrou }) {
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    if (!senha) return setErro("Digite a senha do painel.");
    setErro("");
    setEnviando(true);
    try {
      if (await sessao("entrar", senha)) onEntrou();
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AuthShell subtitle="Painel da loja">
      <form className="auth__form" onSubmit={onSubmit}>
        <div className="auth__field">
          <label className="auth__label" htmlFor="adm-senha">
            Senha do painel
          </label>
          <div className="auth__input-wrap">
            <input
              id="adm-senha"
              className="auth__input"
              type={ver ? "text" : "password"}
              autoComplete="current-password"
              autoFocus
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
            <button
              type="button"
              className="auth__eye"
              onClick={() => setVer((v) => !v)}
              aria-label={ver ? "Esconder senha" : "Mostrar senha"}
            >
              <img src="/assets/login/icon-eye-off.svg" alt="" />
            </button>
          </div>
        </div>
        {erro && <p className="auth__error">{erro}</p>}
        <div className="auth__submit-block">
          <button className="auth__submit" type="submit" disabled={enviando}>
            {enviando ? "Entrando…" : "Entrar"}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}

export default function AdminLayout() {
  // null = ainda perguntando ao servidor se o cookie de sessão vale
  const [logado, setLogado] = useState(null);

  useEffect(() => {
    sessao("checar")
      .then(setLogado)
      .catch(() => setLogado(false));
    // qualquer chamada que receber 401 derruba pra tela de senha
    const cair = () => setLogado(false);
    window.addEventListener("gn-admin-sair", cair);
    return () => window.removeEventListener("gn-admin-sair", cair);
  }, []);

  async function sair() {
    await sessao("sair").catch(() => {});
    setLogado(false);
  }

  if (logado === null) return <div className="adm adm--vazio">Carregando o painel…</div>;
  if (!logado) return <Entrar onEntrou={() => setLogado(true)} />;

  return (
    <div className="adm">
      <aside className="adm__side">
        {/* A logo REAL do site (Wordmark) no lugar do texto "G-NATION", e
            leva pra HOME — é a saída do painel de volta pra loja. O
            Dashboard continua no primeiro item do menu abaixo. */}
        <Link className="adm__marca" to="/" title="Voltar para a loja">
          <Wordmark flat className="adm__marca-logo" />
          <span className="adm__marca-tag">ADMIN</span>
        </Link>

        <nav className="adm__nav">
          {SECOES.map((s) => (
            <NavLink
              key={s.para}
              to={s.para}
              end={s.fim}
              className={({ isActive }) =>
                `adm__nav-item${isActive ? " is-ativo" : ""}`
              }
            >
              <Icone nome={s.icone} />
              {s.rotulo}
            </NavLink>
          ))}
        </nav>

        <div className="adm__eu">
          <span className="adm__eu-foto" aria-hidden="true">
            G
          </span>
          <span className="adm__eu-txt">
            <strong>G-Nation</strong>
            <a href={LOJA_ADMIN} target="_blank" rel="noreferrer">
              Abrir na Shopify ↗
            </a>
          </span>
          <button type="button" className="adm__sair" onClick={sair}>
            Sair
          </button>
        </div>
      </aside>

      <main className="adm__main">
        <Outlet />
      </main>
    </div>
  );
}
