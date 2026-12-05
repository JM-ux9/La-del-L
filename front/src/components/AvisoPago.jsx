import { useEffect, useState } from "react";
import "./AvisoPago.css";
import { translate } from "../i18n/messages.js";

function AvisoPago({ locale = "es" }) {
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pago = params.get("pago");
    if (pago !== "exitoso") return;

    setResultado(pago);
    params.delete("pago");
    const query = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`
    );

    const timeout = window.setTimeout(() => setResultado(null), 6000);
    return () => window.clearTimeout(timeout);
  }, []);

  if (!resultado) return null;

  return (
    <div className="aviso-pago aviso-pago--exitoso" role="status" aria-live="polite">
      <span>{locale === "en" ? "Payment successful! You can view your order here." : "¡Pago realizado correctamente! Puedes consultar tu pedido aquí."}</span>
      <button
        type="button"
        className="aviso-pago-cerrar"
        onClick={() => setResultado(null)}
        aria-label={translate(locale, "close")}
      >
        ×
      </button>
    </div>
  );
}

export default AvisoPago;
