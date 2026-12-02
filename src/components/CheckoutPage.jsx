import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useCart } from "../CartContext";
import Wordmark from "./Wordmark";
import "./CheckoutPage.css";

// /checkout — ponte pro checkout da Shopify.
//
// Monta o carrinho na Shopify com as variantes da sacola e manda pra lá:
// frete, cupom, PIX/cartão e o pedido nascem na Shopify (e aparecem no
// /admin e no admin da Shopify na hora). A sacola local é esvaziada só
// quando a URL do checkout chega — se a Shopify falhar, nada se perde.
export default function CheckoutPage() {
  const { itens, finalizar, limpar } = useCart();
  const [erro, setErro] = useState("");
  const foi = useRef(false);

  useEffect(() => {
    if (foi.current || itens.length === 0) return;
    foi.current = true;
    finalizar()
      .then((url) => {
        limpar();
        window.location.assign(url);
      })
      .catch((e) => {
        foi.current = false;
        setErro(e.message || "Não foi possível abrir o pagamento.");
      });
  }, [itens, finalizar, limpar]);

  return (
    <div className="ck">
      <motion.div
        className="ck__card"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <Wordmark flat className="ck__logo" />
        {itens.length === 0 && !erro ? (
          <>
            <p className="ck__titulo">Sua sacola está vazia</p>
            <Link className="ck__btn" to="/colecao/g-shop">
              Ver a vitrine
            </Link>
          </>
        ) : erro ? (
          <>
            <p className="ck__titulo">Não deu pra abrir o pagamento</p>
            <p className="ck__txt">{erro}</p>
            <Link className="ck__btn" to="/">
              Voltar pra loja
            </Link>
          </>
        ) : (
          <>
            <span className="ck__spin" aria-hidden="true" />
            <p className="ck__titulo">Indo para o pagamento seguro</p>
            <p className="ck__txt">PIX, cartão em até 12x e frete calculado no próximo passo.</p>
          </>
        )}
      </motion.div>
    </div>
  );
}
