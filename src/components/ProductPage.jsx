import { useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useCatalog, useSite } from "../CatalogContext";
import Wordmark from "./Wordmark";
import Navbar from "./Navbar";
import { useCart } from "../CartContext";
import "./ProductPage.css";
import { fotoProduto } from "../lib/img";
import { brl } from "../lib/shopify";

// Motion da página (framer-motion): foto entra com fade+scale suave, a
// coluna de info revela em stagger (categoria → título → preço →
// seletores → CTAs → descrição → frete), chips e botões respondem com
// spring no hover/tap, e os cards do "Confira também" sobem em cascata
// ao entrar na viewport.
const EASE = [0.16, 1, 0.3, 1];
const itemVariants = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

// Porte fiel do node 27:400 "detalhe-produto" do Figma
// (TXte9vygIeSP76UVjnbwLT) — estrutura, espaçamento, cores e tipografia
// são os do arquivo original (via get_design_context + download_assets),
// navbar e footer próprios dessa tela (diferentes do Navbar/Footer do
// resto do site, porque no Figma são componentes distintos).
//
// Conteúdo: agora real por produto, via slug (fonte única em
// src/data/products.js) — título, preço, foto, materiais, tamanhos e
// descrição são os do produto clicado, não mais o placeholder "ICE COLD
// CUBAN LINK v2" fixo. "Confira também" lista os outros produtos reais,
// cada um linkando pra própria página.
//
// Fontes: Benzin-Bold não é licenciada/disponível — mantido o substituto
// já usado no resto do projeto (var(--font-mono), JetBrains Mono 700).
// Archivo Black e Open Sauce One são fontes reais do Google Fonts.
// Primeira combinação disponível vira a seleção inicial — a página nunca
// abre oferecendo uma variante esgotada se existe outra em estoque.
function selecaoInicial(product) {
  if (!product) return {};
  const v = product.variantes.find((x) => x.disponivel) || product.variantes[0];
  return v ? { ...v.opcoes } : {};
}

export default function ProductPage() {
  const { slug } = useParams();
  const { produtos, buscarPorSlug, carregado } = useCatalog();
  const product = buscarPorSlug(slug);
  const navigate = useNavigate();
  const freteTitulo = useSite("frete_titulo", "FRETE GRÁTIS PARA TODO BRASIL");
  const freteTexto = useSite("frete_texto", "Entrega expressa entre 2 e 5 dias úteis.");
  const sobreMarca = useSite(
    "sobre_marca",
    "Marca de joias e acessórios de streetwear premium. Cultura de rua com acabamento de luxo. Curadoria fechada, peças com presença, preço que filtra."
  );
  const emailContato = useSite("email_contato", "contato@gnation.com.br");
  const horario = useSite("horario", "Seg - Sex: 09h às 18h");

  const [escolha, setEscolha] = useState(() => selecaoInicial(product));
  // Abrindo a peça direto pelo link, o catálogo ainda não chegou no
  // primeiro render e a escolha nascia vazia — nenhuma variante batia e o
  // botão ficava em "ESGOTADO". Preenche quando o produto aparecer.
  useEffect(() => {
    if (product && Object.keys(escolha).length === 0) setEscolha(selecaoInicial(product));
  }, [product]); // eslint-disable-line react-hooks/exhaustive-deps
  const [fotoAtiva, setFotoAtiva] = useState(null);
  const { adicionar } = useCart();

  // A variante é a combinação exata das opções escolhidas.
  const variante = useMemo(() => {
    if (!product) return null;
    return (
      product.variantes.find((v) =>
        product.opcoes.every((o) => v.opcoes[o.nome] === escolha[o.nome])
      ) || (product.opcoes.length === 0 ? product.variantes[0] : null)
    );
  }, [product, escolha]);

  // Uma opção só fica clicável se, mantidas as outras escolhas, existe
  // combinação à venda com ela.
  function valorDisponivel(nome, valor) {
    return product.variantes.some(
      (v) =>
        v.disponivel &&
        v.opcoes[nome] === valor &&
        product.opcoes.every((o) => o.nome === nome || v.opcoes[o.nome] === escolha[o.nome])
    );
  }

  function escolher(nome, valor) {
    setEscolha((e) => ({ ...e, [nome]: valor }));
    setFotoAtiva(null);
  }

  const podeComprar = !!variante?.disponivel;

  function addToCart() {
    if (!podeComprar) return;
    adicionar(product, variante);
  }

  function comprarAgora() {
    if (!podeComprar) return;
    adicionar(product, variante, { abrir: false });
    navigate("/checkout");
  }

  if (!product) {
    return (
      <div className="pp pp--empty">
        <p>{carregado ? "Produto não encontrado." : "Carregando a peça…"}</p>
        {carregado && <Link to="/">Voltar pra home</Link>}
      </div>
    );
  }

  const fotos = product.imagens.length ? product.imagens : [product.img].filter(Boolean);
  const photoUrl = fotoProduto(fotoAtiva || variante?.img || product.img);
  const preco = variante ? brl(variante.preco) : product.price;
  const precoCheio =
    variante?.precoCheio && variante.precoCheio > variante.preco ? brl(variante.precoCheio) : null;

  const others = produtos.filter((p) => p.slug !== product.slug).slice(0, 3);

  return (
    <div className="pp">
      <Navbar variant="inline" />

      <div className="pp__main">
        <div className="pp__gallery">
          <motion.div
            className="pp__main-photo"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease: EASE }}
          >
            <img src={photoUrl} alt={product.title} />
          </motion.div>
          {fotos.length > 1 && (
            <div className="pp__thumbs">
              {fotos.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`pp__thumb${f === photoUrl ? " is-active" : ""}`}
                  onClick={() => setFotoAtiva(f)}
                  aria-label="Ver foto"
                >
                  <img src={f} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <motion.div
          className="pp__info"
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } } }}
        >
          <motion.div className="pp__title-block" variants={itemVariants}>
            <span className="pp__eyebrow">{product.category}</span>
            <h1 className="pp__title">{product.title}</h1>
            <p className="pp__price">
              {precoCheio && <s className="pp__price-full">{precoCheio}</s>}
              {preco}
            </p>
          </motion.div>

          {product.opcoes.length > 0 && (
            <motion.div className="pp__selectors" variants={itemVariants}>
              {product.opcoes.map((o) => (
                <div className="pp__selector" key={o.nome}>
                  <span className="pp__selector-label">{o.nome}</span>
                  <div className="pp__chips">
                    {o.valores.map((m) => {
                      const livre = valorDisponivel(o.nome, m);
                      return (
                        <motion.button
                          key={m}
                          type="button"
                          className={`pp__chip${m.length <= 4 ? " pp__chip--size" : ""}${
                            m === escolha[o.nome] ? " is-active" : ""
                          }${livre ? "" : " is-esgotado"}`}
                          onClick={() => escolher(o.nome, m)}
                          title={livre ? m : `${m} — esgotado`}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.94 }}
                          transition={{ type: "spring", stiffness: 420, damping: 22 }}
                        >
                          {m.toUpperCase()}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          <motion.div className="pp__actions" variants={itemVariants}>
            <motion.button
              type="button"
              className="pp__btn pp__btn--atc"
              onClick={addToCart}
              disabled={!podeComprar}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 380, damping: 22 }}
            >
              {podeComprar ? "ADICIONAR AO CARRINHO" : "ESGOTADO"}
            </motion.button>
            <motion.button
              type="button"
              className="pp__btn pp__btn--buy"
              onClick={comprarAgora}
              disabled={!podeComprar}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 380, damping: 22 }}
            >
              COMPRAR AGORA
            </motion.button>
          </motion.div>

          <motion.div className="pp__description" variants={itemVariants}>
            <h3>SOBRE A PEÇA</h3>
            <p style={{ whiteSpace: "pre-line" }}>{product.description}</p>
          </motion.div>

          <motion.div className="pp__shipping" variants={itemVariants}>
            <img src="/assets/produto/icon-truck.svg" alt="" />
            <div>
              <strong>{freteTitulo}</strong>
              <span>{freteTexto}</span>
            </div>
          </motion.div>
        </motion.div>
      </div>

      <div className="pp__others">
        <motion.h2
          className="pp__others-title"
          initial={{ opacity: 0, x: -30 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          CONFIRA
          <br />
          TAMBÉM:
        </motion.h2>
        <div className="pp__others-grid">
          {others.map((p, i) => (
            <motion.div
              key={p.slug}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.55, delay: i * 0.12, ease: EASE }}
            >
              <Link className="pp__others-card" to={`/produto/${p.slug}`}>
                <p className="pp__others-card-title">{p.title}</p>
                <motion.div
                  className="pp__others-photo"
                  whileHover={{ scale: 1.05 }}
                  transition={{ duration: 0.45, ease: EASE }}
                >
                  <img src={fotoProduto(p.img)} alt={p.title} />
                </motion.div>
                <span className="pp__others-price">{p.price}</span>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>

      <footer className="pp__footer">
        <div className="pp__footer-accent" />
        <div className="pp__footer-main">
          <div className="pp__footer-brand">
            <h4><Wordmark flat /></h4>
            <p>{sobreMarca}</p>
            <div className="pp__footer-socials">
              <span>SIGA A CULTURA</span>
              <div className="pp__footer-social-icons">
                <img src="/assets/produto/icon-social-1.svg" alt="Instagram" />
                <img src="/assets/produto/icon-social-2.svg" alt="TikTok" />
              </div>
            </div>
          </div>
          <div className="pp__footer-links">
            <span>NAVEGAÇÃO</span>
            <Link to="/">Início</Link>
            <Link to="/colecao/g-shop">Produtos</Link>
            <a href="/#lancamentos">Lançamentos</a>
            <a href="/#depoimentos">Depoimentos</a>
            <Link to="/contato">Contato</Link>
          </div>
          <div className="pp__footer-contact">
            <span>ATENDIMENTO</span>
            <div>
              <p className="pp__footer-contact-label">Email</p>
              <p className="pp__footer-contact-value">{emailContato}</p>
            </div>
            <div>
              <p className="pp__footer-contact-label">Horário</p>
              <p className="pp__footer-contact-value">{horario}</p>
            </div>
          </div>
        </div>
        <div className="pp__footer-divider" />
        <div className="pp__footer-bottom">
          <p>© 2024 <Wordmark flat /> URBAN JEWELRY. TODOS OS DIREITOS RESERVADOS.</p>
          <div className="pp__footer-legal">
            <span>Políticas de Privacidade</span>
            <span>Termos de Uso</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
