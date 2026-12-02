import { Link } from "react-router-dom";
import Wordmark from "./Wordmark";
import "./Footer.css";
import { useCatalog, useSite } from "../CatalogContext";

// Porte fiel do node 27:196 "footer-g-nation" da HOME do Figma
// (TXte9vygIeSP76UVjnbwLT), via get_design_context + download_assets:
// barra de acento vermelha 4px, footer-main (padding 80/150/60) com 3
// colunas — marca+socials / Navegação / Atendimento — linha divisória e
// footer-bottom (padding 32/150) com copyright + links legais. Fonte
// Inter em todo o bloco (é o que o Figma usa aqui, não JetBrains).
// O footer que estava no projeto (About/Works, Juiz de Fora, TikTok,
// "2026 © G-Nation") não existia no arquivo — foi substituído por este.
export default function Footer() {
  const sobre = useSite(
    "sobre_marca",
    "Marca de joias e acessórios de streetwear premium. Cultura de rua com acabamento de luxo. Curadoria fechada, peças com presença, preço que filtra."
  );
  const instagram = useSite("instagram_url", "https://instagram.com/gnation");
  const whatsapp = useSite("whatsapp", "5532988887777");
  const email = useSite("email_contato", "contato@gnation.com.br");
  const horario = useSite("horario", "Seg - Sex: 09h às 18h");
  const { depoimentos } = useCatalog();
  const linkWhats = `https://wa.me/${String(whatsapp).replace(/\D/g, "")}`;
  return (
    <footer className="footer" id="contato">
      <div className="footer__accent" />

      <div className="footer__main">
        <div className="footer__brand">
          <div className="footer__logo-wrap">
            <p className="footer__wordmark"><Wordmark flat /></p>
            <p className="footer__tagline">{sobre}</p>
          </div>
          <div className="footer__socials">
            <p className="footer__col-title">Siga a cultura</p>
            {/* REDES — eram três ícones, e dois deles usavam `x.svg`, que
                NÃO é o logo do X: abrindo o arquivo, o id é "circle-x",
                o placeholder de "ícone não encontrado" do Figma. O
                próprio arquivo de design tem três quadrados brancos
                vazios aqui, então nunca houve ícone pra portar.

                Em vez de repetir o buraco ou desenhar à mão o glifo de
                uma marca registrada (que sai torto e é o tipo de coisa
                que denuncia arte gerada), a rede vira um chip de texto na
                tipografia da casa — mesma linguagem dos filtros da
                vitrine. E são as duas redes que o cliente informou ter:
                Instagram e WhatsApp. */}
            <div className="footer__social-row">
              <a
                className="footer__social"
                href={instagram}
                target="_blank"
                rel="noopener"
              >
                <img src="/assets/footer/instagram.svg" alt="" aria-hidden="true" />
                Instagram
              </a>
              <a
                className="footer__social"
                href={linkWhats}
                target="_blank"
                rel="noopener"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="footer__col">
          <p className="footer__col-title">Navegação</p>
          <div className="footer__links">
            <Link to="/">Início</Link>
            <Link to="/colecao/g-shop">Produtos</Link>
            <Link to="/#lancamentos">Lançamentos</Link>
            {depoimentos?.length > 0 && <Link to="/#depoimentos">Depoimentos</Link>}
            <a href={linkWhats} target="_blank" rel="noopener">Contato</a>
          </div>
        </div>

        <div className="footer__col">
          <p className="footer__col-title">Atendimento</p>
          <div className="footer__info">
            <div className="footer__info-block">
              <p className="footer__info-label">Email</p>
              <a className="footer__info-value" href={`mailto:${email}`}>{email}</a>
            </div>
            <div className="footer__info-block">
              <p className="footer__info-label">Horário</p>
              <p className="footer__info-value">{horario}</p>
            </div>
            <div className="footer__info-block">
              <p className="footer__info-label">Pagamento</p>
              {/* PAGAMENTO — mesma história: `pay-1.svg` também é o
                  "circle-x" placeholder, e aparecia duas vezes. Agora diz
                  os meios que o checkout realmente oferece, escritos.
                  Bandeira de cartão a gente não desenha: são marcas de
                  terceiros e o site não sabe quais o gateway vai aceitar
                  até ele ser escolhido. */}
              <div className="footer__pay-row">
                <span className="footer__pay">Pix</span>
                <span className="footer__pay">Cartão</span>
                <span className="footer__pay">Boleto</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="footer__divider" />

      <div className="footer__bottom">
        <p>© {new Date().getFullYear()} <Wordmark flat /> URBAN JEWELRY. TODOS OS DIREITOS RESERVADOS.</p>
        <div className="footer__legal">
          <span>Políticas de Privacidade</span>
          <span>Termos de Uso</span>
          <span>Trocas e Devoluções</span>
        </div>
      </div>
    </footer>
  );
}
