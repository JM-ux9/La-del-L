import { useState } from "react";
import { generarYDescargarFactura } from "../services/facturas.js";
import { translate, translateError } from "../i18n/messages.js";

function BotonFacturaAdmin({ pedidoId, locale = "es" }) {
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState(null);

  async function descargarFactura() {
    setGenerando(true);
    setError(null);
    try {
      await generarYDescargarFactura(pedidoId);
    } catch (err) {
      setError(translateError(err.message, locale));
    } finally {
      setGenerando(false);
    }
  }

  return (
    <span>
      <button type="button" onClick={descargarFactura} disabled={generando}>
        {generando
          ? translate(locale, "generatingInvoice")
          : translate(locale, "downloadInvoice")}
      </button>
      {error && <span className="admin-error" role="alert">{error}</span>}
    </span>
  );
}

export default BotonFacturaAdmin;
