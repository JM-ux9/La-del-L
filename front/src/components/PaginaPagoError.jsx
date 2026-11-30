import "./PaginaPagoError.css";
import { translate, translateError } from "../i18n/messages.js";

function PaginaPagoError({ locale = "es" }) {
  const params = new URLSearchParams(window.location.search);
  const error = translateError(
    params.get("error") || translate(locale, "paymentGenericError"),
    locale
  );
  const tipo = params.get("tipo") || "pago";

  function volverAlCheckout() {
    window.location.href = locale === "en" ? "/en/checkout/" : "/checkout/";
  }

  function volverAlInicio() {
    window.location.href = locale === "en" ? "/en/" : "/";
  }

  return (
    <section className="pago-error-page">
      <div className="pago-error-panel">
        <h2 className="pago-error-titulo">{translate(locale, "paymentError")}</h2>
        <p className="pago-error-mensaje">{error}</p>
        <div className="pago-error-actions">
          <button className="pago-error-volver" onClick={volverAlCheckout}>{translate(locale, "backToCheckout")}</button>
          <button className="pago-error-inicio" onClick={volverAlInicio}>{translate(locale, "paymentErrorHome")}</button>
        </div>
      </div>
    </section>
  );
}

export default PaginaPagoError;