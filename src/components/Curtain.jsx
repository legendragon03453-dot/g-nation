import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import "./Curtain.css";
import ImageCrossfade from "./ImageCrossfade";
import LogoG from "./LogoG";
import { useCatalog, useSite } from "../CatalogContext";
import PecaCard from "./PecaCard";

const LEFT_IMAGES = [
  "/assets/hero/slice-left-1.png",
  "/assets/hero/slice-left-2.jpg",
  "/assets/hero/slice-left-3.jpg",
];

const RIGHT_IMAGES = [
  "/assets/hero/slice-right-1.png",
  "/assets/hero/slice-right-2.jpg",
  "/assets/hero/slice-right-3.jpg",
];

// Grid de lançamentos — título/preço/foto/link vêm da fonte única de
// produtos (src/data/products.js). Agora 6 peças (3x2): os 4 originais
// + as duas pulseiras novas com foto REAL baixada do Figma (nodes
// 27:11/27:10 — Trevo Rosé e Trevo Gold).
// Ordem preferida da faixa de lançamentos. Quem marcar "mostrar em
// destaque" no painel entra na frente — é assim que o dono promove uma
// coleção nova sem pedir deploy.
const PREFERIDAS = [
  "trevo-royal",
  "trevo-rose",
  "trevo-gold",
  "cubana-cravejada",
  "tennis-ice",
  "anel-cruz-ice",
];

// Quantas peças a faixa mostra: 2 fileiras cheias da grade.
//   desktop → 4 colunas × 2 = 8 peças
//   celular → 2 colunas × 2 = 4 peças
// Sempre múltiplo do número de colunas, pra malha não abrir buraco na
// última fileira. O dono pode marcar quantas quiser como destaque no
// painel; a home mostra as primeiras.
const CONFIG_DESKTOP = { cabem: 8, porFileira: 4 };
const CONFIG_MOBILE = { cabem: 4, porFileira: 2 };

// Media query reativa: recalcula quando a largura cruza o ponto do
// layout mobile (o mesmo 900px em que a grade da Curtain vira 2 colunas),
// inclusive ao girar o aparelho.
function useEhMobile() {
  const [ehMobile, setEhMobile] = useState(
    typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const ouvir = (e) => setEhMobile(e.matches);
    mq.addEventListener("change", ouvir);
    return () => mq.removeEventListener("change", ouvir);
  }, []);
  return ehMobile;
}

export function useLancamentos() {
  const { produtos, destaques } = useCatalog();
  const ehMobile = useEhMobile();
  const { cabem, porFileira } = ehMobile ? CONFIG_MOBILE : CONFIG_DESKTOP;

  const preferidas = PREFERIDAS.map((s) => produtos.find((p) => p.slug === s)).filter(
    Boolean
  );

  // Ordem: quem está em destaque no painel primeiro, depois a lista
  // preferida do desenho original, depois o resto do catálogo — assim a
  // faixa se completa sozinha mesmo que o dono tire peças de linha.
  const vistos = new Set();
  const fila = [...destaques, ...preferidas, ...produtos].filter((p) =>
    vistos.has(p.slug) ? false : vistos.add(p.slug)
  );

  // Arredonda PRA BAIXO até fechar a fileira. Catálogo com 5 peças
  // ativas mostra 4 (mobile) ou 3 (desktop), nunca a malha quebrada.
  const teto = Math.min(fila.length, cabem);
  const cheias = teto - (teto % porFileira);
  return fila.slice(0, cheias);
}

// O visual do card mora em <PecaCard/> — o mesmo que o "Confira também"
// usa. Aqui fica só a classe da malha (curtain__lanc-card), que desenha
// os fios entre as células desta grade.
function LancCard({ p, i }) {
  return <PecaCard p={p} i={i} className="curtain__lanc-card" />;
}

// Categorias + Lançamentos, sem pin. Antes era uma cortina de 2.000px de
// rolagem travada (as fotos abriam como portas e a grade surgia atrás);
// agora são dois blocos normais: as duas categorias lado a lado e, logo
// abaixo, a grade de lançamentos. Mesmo conteúdo, mesmo painel.
const tagAnim = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.4 },
  transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1], delay },
});

function Categoria({ fotos, nome, href, cta, delay }) {
  return (
    <Link className="curtain__cat" to={href}>
      <ImageCrossfade images={fotos} className="curtain__cat-img" />
      <motion.span className="curtain__cat-tag" {...tagAnim(delay)}>
        <span className="curtain__cat-label"><LogoG />{nome}</span>
        <span className="curtain__cat-cta">{cta} <span aria-hidden="true">→</span></span>
      </motion.span>
    </Link>
  );
}

export default function Curtain() {
  const fotosEsquerda = useSite("cortina_esquerda", LEFT_IMAGES);
  const fotosDireita = useSite("cortina_direita", RIGHT_IMAGES);
  const LANCAMENTOS = useLancamentos();

  return (
    <>
      <section className="curtain__cats" aria-label="Categorias">
        <Categoria fotos={fotosEsquerda} nome="-Shop" href="/colecao/g-shop" cta="Ver peças" delay={0} />
        <Categoria fotos={fotosDireita} nome="-Customizadas" href="/colecao/g-customizadas" cta="Ver customizadas" delay={0.1} />
      </section>

      <section className="curtain__lancamentos" id="lancamentos">
        <div className="curtain__lanc-head">
          <h2>
            LANÇAMENTOS <span className="curtain__lanc-sub">Peso novo</span>
          </h2>
          <Link className="curtain__lanc-more" to="/colecao/g-shop">
            Ver tudo <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="curtain__lanc-grid">
          {LANCAMENTOS.map((p, i) => (
            <LancCard p={p} i={i} key={p.slug} />
          ))}
        </div>
      </section>
    </>
  );
}
