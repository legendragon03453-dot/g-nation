import { useLayoutEffect } from "react";
import { Routes, Route, Navigate, useParams, useLocation, useNavigationType } from "react-router-dom";
import RadarBackground from "./components/RadarBackground";
import SoundToggle from "./components/SoundToggle";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Curtain from "./components/Curtain";
import Depoimentos from "./components/Depoimentos";
import ImageGrid from "./components/ImageGrid";
import OutrosProdutos from "./components/OutrosProdutos";
import Footer from "./components/Footer";
import ProductPage from "./components/ProductPage";
import CollectionPage from "./components/CollectionPage";
import NotFoundPage from "./components/NotFoundPage";
import CheckoutPage from "./components/CheckoutPage";
import CartDrawer from "./components/CartDrawer";
import AdminLayout from "./components/admin/AdminLayout";
import AdminDashboard from "./components/admin/AdminDashboard";
import AdminPedidos from "./components/admin/AdminPedidos";
import AdminProdutos from "./components/admin/AdminProdutos";
import AdminClientes from "./components/admin/AdminClientes";
import AdminCupons from "./components/admin/AdminCupons";
import AdminCarrinhos from "./components/admin/AdminCarrinhos";
import AdminSite from "./components/admin/AdminSite";
import AdminConfiguracoes from "./components/admin/AdminConfiguracoes";
import { URL_CONTA } from "./lib/shopify";
import { CartProvider } from "./CartContext";
import { CatalogProvider } from "./CatalogContext";

// Home enxuta, na ordem exata do frame HOME do Figma (27:39):
// NAVBAR (27:40) → HERO (27:57) → CATEGORIA (27:64, as fatias da Curtain)
// → DESTAQUE DE LANÇAMENTO (27:77, revelado atrás da Curtain) →
// PROVA SOCIAL/Depoimentos (27:103) → PROVA SOCIAL/Banner Duplo (27:172,
// ImageGrid) → OUTROS PRODUTOS (27:176) → footer (27:196).
// Seções que existiam no código mas NÃO existem no Figma (Shop, About,
// Works, Services, Testimonials antigo, Contact, Mosaic) foram removidas
// da home — os arquivos continuam no repositório, só saíram da rota.
function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Curtain />
        <Depoimentos />
        <ImageGrid />
        <OutrosProdutos />
      </main>
      <Footer />
    </>
  );
}

// key={slug} força remount ao trocar de produto via navegação client-side
// (ex.: clicar em "Confira também") — sem isso o React Router só re-
// renderiza a mesma instância, e o useState local (foto ativa, material,
// tamanho selecionado) ficaria preso no produto anterior.
function ProductPageRoute() {
  const { slug } = useParams();
  return <ProductPage key={slug} />;
}

function CollectionPageRoute() {
  const { slug } = useParams();
  return <CollectionPage key={slug} />;
}

// ProductPage e CollectionPage têm navbar/footer próprios (fiéis aos
// nodes 27:400 e 27:670 do Figma) — ficam direto na rota.
// O botão de som acompanha as páginas de conteúdo do site; numa tela de
// entrada (login) ele só polui o canto. Único uso da rota aqui.
// O painel também entra aqui: é ferramenta de trabalho, e música tocando
// enquanto o dono despacha pedido é ruído, não atmosfera.
const ROTAS_SEM_SOM = ["/admin", "/checkout"];

// Conta de cliente = área de cliente da Shopify (pedidos, rastreio,
// endereços). As rotas antigas do site levam pra lá.
function IrParaConta() {
  if (typeof window !== "undefined") window.location.replace(URL_CONTA);
  return null;
}

// Trocou de página → começa do topo. Sem isto o SPA mantinha a rolagem
// da página anterior: clicar numa peça lá embaixo na home abria a página
// do produto já rolada até o "Confira também". No "voltar" (POP) não
// mexe, pra pessoa voltar onde estava. Link com âncora desce até a
// seção.
function TopoAoNavegar() {
  const { pathname, hash, key } = useLocation();
  const tipo = useNavigationType();
  useLayoutEffect(() => {
    if (tipo === "POP") return;
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return;
    }
    // Link com âncora (#lancamentos, #contato): a seção pode ainda não
    // existir no primeiro render (catálogo carregando), então tenta por
    // até ~2s.
    let tentativas = 0;
    let t;
    const ir = () => {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (tentativas++ < 20) {
        t = setTimeout(ir, 100);
      }
    };
    ir();
    return () => clearTimeout(t);
  }, [pathname, hash, key, tipo]);
  return null;
}

function SiteSound() {
  const { pathname } = useLocation();
  const nua = ROTAS_SEM_SOM.some((r) => pathname.startsWith(r));
  return nua ? null : <SoundToggle />;
}

function App() {
  return (
    // Catálogo por fora da sacola: a sacola guarda peças que vieram do
    // catálogo, nunca o contrário.
    <CatalogProvider>
    <CartProvider>
      <RadarBackground />
      <SiteSound />
      <TopoAoNavegar />
      <div className="app-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/produto/:slug" element={<ProductPageRoute />} />
          <Route path="/colecao/:slug" element={<CollectionPageRoute />} />
          {/* Conta de cliente e pedidos: área da Shopify */}
          <Route path="/login" element={<IrParaConta />} />
          <Route path="/criar-conta" element={<IrParaConta />} />
          <Route path="/conta" element={<IrParaConta />} />
          <Route path="/pedido/:id" element={<IrParaConta />} />
          {/* ponte pro checkout da Shopify */}
          <Route path="/checkout" element={<CheckoutPage />} />
          {/* contato é uma seção da home; /contato digitado ou de link antigo dava 404 */}
          <Route path="/contato" element={<Navigate to="/#contato" replace />} />

          {/* PAINEL DA LOJA (Figma 27:545). Rotas aninhadas: a sidebar
              vive no AdminLayout e cada seção tem URL própria — assim o
              dono consegue guardar /admin/pedidos nos favoritos e o botão
              voltar do navegador funciona entre as seções.
              O layout barra quem não é admin; o RLS barra de novo no
              banco, então nem forçando o estado no console vem dado. */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="pedidos" element={<AdminPedidos />} />
            <Route path="produtos" element={<AdminProdutos />} />
            <Route path="clientes" element={<AdminClientes />} />
            <Route path="cupons" element={<AdminCupons />} />
            <Route path="pedidos/:id" element={<AdminPedidos />} />
            <Route path="produtos/:id" element={<AdminProdutos />} />
            <Route path="carrinhos" element={<AdminCarrinhos />} />
            <Route path="site" element={<AdminSite />} />
            <Route path="configuracoes" element={<AdminConfiguracoes />} />
          </Route>

          {/* Sem esta, qualquer URL errada renderizava NADA: o rewrite da
              Vercel devolve 200 pra tudo, então quem trata é o roteador. */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
      {/* fora do .app-content: a gaveta cobre a página inteira */}
      <CartDrawer />
    </CartProvider>
    </CatalogProvider>
  );
}

export default App;
