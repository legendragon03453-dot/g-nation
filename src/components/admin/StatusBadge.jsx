// Etiquetas de status do pedido — mesmas cores do Figma (verde = deu
// certo, amarelo = esperando, azul = andando, vermelho = problema),
// agora traduzindo os status da Shopify.
export const PAGAMENTO = {
  PAID: { rotulo: "Pago", tom: "ok" },
  PENDING: { rotulo: "Pagamento pendente", tom: "espera" },
  AUTHORIZED: { rotulo: "Autorizado", tom: "andando" },
  PARTIALLY_PAID: { rotulo: "Pago em parte", tom: "espera" },
  PARTIALLY_REFUNDED: { rotulo: "Reembolso parcial", tom: "andando" },
  REFUNDED: { rotulo: "Reembolsado", tom: "ruim" },
  VOIDED: { rotulo: "Anulado", tom: "ruim" },
  EXPIRED: { rotulo: "Expirado", tom: "ruim" },
};

export const ENVIO = {
  UNFULFILLED: { rotulo: "A enviar", tom: "espera" },
  PARTIALLY_FULFILLED: { rotulo: "Enviado em parte", tom: "andando" },
  FULFILLED: { rotulo: "Enviado", tom: "ok" },
  IN_PROGRESS: { rotulo: "Em preparo", tom: "andando" },
  ON_HOLD: { rotulo: "Em espera", tom: "espera" },
  SCHEDULED: { rotulo: "Agendado", tom: "andando" },
  RESTOCKED: { rotulo: "Devolvido", tom: "ruim" },
  PENDING_FULFILLMENT: { rotulo: "A enviar", tom: "espera" },
  OPEN: { rotulo: "A enviar", tom: "espera" },
};

export function StatusBadge({ mapa, valor, rotulo, tom }) {
  const s = mapa ? mapa[valor] || { rotulo: valor || "—", tom: "espera" } : { rotulo, tom };
  return <span className={`adm__badge adm__badge--${s.tom}`}>{s.rotulo}</span>;
}

export function StatusPedido({ pedido }) {
  if (pedido.cancelledAt) return <StatusBadge rotulo="Cancelado" tom="ruim" />;
  return (
    <span className="adm__badges">
      <StatusBadge mapa={PAGAMENTO} valor={pedido.displayFinancialStatus} />
      <StatusBadge mapa={ENVIO} valor={pedido.displayFulfillmentStatus} />
    </span>
  );
}
