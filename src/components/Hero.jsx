import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useCatalog, useSite } from "../CatalogContext";
import Wordmark from "./Wordmark";
import Ticker from "./Ticker";
import { fotoProduto } from "../lib/img";
import "./Hero.css";

// Hero compacto: uma tela só. O filme da peça roda sozinho em loop no
// fundo, o título e o CTA ficam no canto de baixo e as duas peças
// escolhidas no painel (/admin → Site: hero_peca_1 / hero_peca_2) ficam
// ao lado. A versão anterior era um scrollytelling de ~4.200px de
// rolagem (papel rasgado + 3 capítulos) — bonita, mas pesada de entender
// e longa demais antes de a pessoa ver qualquer produto.

function PecaHero({ slug, ordem }) {
  const { buscarPorSlug, destaques, produtos } = useCatalog();
  const p = (slug && buscarPorSlug(slug)) || [...destaques, ...produtos][ordem];
  if (!p) return null;
  return (
    <Link className="hero__card" to={`/produto/${p.slug}`}>
      <span className="hero__card-photo">
        <img src={fotoProduto(p.img)} alt={p.title} loading="lazy" />
      </span>
      <span className="hero__card-info">
        <span className="hero__card-cat">{p.category}</span>
        <span className="hero__card-title">{p.title}</span>
        <span className="hero__card-price">{p.price}</span>
      </span>
    </Link>
  );
}

function useTelaEstreita() {
  const [estreita, setEstreita] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 860px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 860px)");
    const onChange = (e) => setEstreita(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return estreita;
}

const sobe = (delay) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] },
});

export default function Hero() {
  const peca1 = useSite("hero_peca_1", null);
  const peca2 = useSite("hero_peca_2", null);
  const videoUrl = useSite("hero_video_url", null);
  const poster = useSite("hero_poster", "/assets/hero/hero-video-poster-new.jpg");
  const telaEstreita = useTelaEstreita();
  const videoRef = useRef(null);

  // muted + playsInline já liberam o autoplay; o play() explícito cobre
  // o navegador que ignora o atributo quando o src troca (celular↔desktop).
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.play().catch(() => {});
  }, [telaEstreita, videoUrl]);

  return (
    <section className="hero">
      <video
        ref={videoRef}
        className="hero__video"
        src={
          videoUrl ||
          (telaEstreita ? "/assets/hero/hero-video-mobile.mp4" : "/assets/hero/hero-video.mp4")
        }
        poster={poster}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
      />
      <div className="hero__veil" />

      <div className="hero__content">
        <div className="hero__text">
          <motion.p className="hero__eyebrow" {...sobe(0.1)}>
            Joias e acessórios de streetwear premium
          </motion.p>
          <motion.h1 className="hero__title" {...sobe(0.2)}>
            <span className="hero__title-solid">PRESENÇA</span>
            <span className="hero__title-outline">QUE PESA</span>
          </motion.h1>
          <motion.div {...sobe(0.35)}>
            <Link className="hero__cta" to="/colecao/g-shop">
              Ver peças <span aria-hidden="true">→</span>
            </Link>
          </motion.div>
        </div>

        <motion.div className="hero__cards" {...sobe(0.5)}>
          <PecaHero slug={peca1} ordem={0} />
          <PecaHero slug={peca2} ordem={1} />
        </motion.div>
      </div>

      <div className="hero__marquee">
        <Ticker speed={50} direction="left" gap={32} hoverFactor={1} fadeWidth={0}>
          <span className="hero__marquee-text">
            <Wordmark flat /> — STREETWEAR JEWELRY —
          </span>
        </Ticker>
      </div>
    </section>
  );
}
