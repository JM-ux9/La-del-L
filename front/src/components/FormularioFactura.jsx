import { useState } from "react";
import { translate } from "../i18n/messages.js";
import "./FormularioFactura.css";

const RFC_PERSONA_FISICA = "[A-ZÑ&]{4}[0-9]{6}[A-Z0-9]{3}";

function FormularioFactura({ locale = "es", disabled = false, onSubmit }) {
  const [form, setForm] = useState({
    rfc: "",
    nombre: "",
    domicilioFiscalCp: "",
    regimenFiscal: "605",
  });

  function cambiarRegimen(regimenFiscal) {
    setForm({ ...form, regimenFiscal });
  }

  function enviar(event) {
    event.preventDefault();
    onSubmit({
      ...form,
      rfc: form.rfc.trim().toUpperCase(),
      nombre: form.nombre.trim(),
      domicilioFiscalCp: form.domicilioFiscalCp.trim(),
      usoCfdi: "S01",
    });
  }

  return (
    <form className="formulario-factura" onSubmit={enviar}>
      <label>
        {translate(locale, "taxRfc")}
        <input
          required
          minLength={13}
          maxLength={13}
          pattern={RFC_PERSONA_FISICA}
          autoComplete="off"
          value={form.rfc}
          onChange={(event) => setForm({ ...form, rfc: event.target.value.toUpperCase() })}
        />
      </label>
      <label>
        {translate(locale, "taxName")}
        <input
          required
          maxLength={200}
          autoComplete="name"
          value={form.nombre}
          onChange={(event) => setForm({ ...form, nombre: event.target.value })}
        />
      </label>
      <label>
        {translate(locale, "taxPostalCode")}
        <input
          required
          inputMode="numeric"
          minLength={5}
          maxLength={5}
          pattern="[0-9]{5}"
          autoComplete="postal-code"
          value={form.domicilioFiscalCp}
          onChange={(event) => setForm({ ...form, domicilioFiscalCp: event.target.value.replace(/\D/g, "") })}
        />
      </label>
      <label>
        {translate(locale, "taxRegime")}
        <select value={form.regimenFiscal} onChange={(event) => cambiarRegimen(event.target.value)}>
          <option value="605">{translate(locale, "taxRegimeEmployee")}</option>
          <option value="612">{translate(locale, "taxRegimeIndependent")}</option>
          <option value="616">{translate(locale, "taxRegimeUnemployed")}</option>
        </select>
      </label>
      <button type="submit" disabled={disabled}>
        {disabled ? translate(locale, "generatingInvoice") : translate(locale, "generateInvoice")}
      </button>
      <p className="factura-demostrativa">{translate(locale, "demoInvoiceNotice")}</p>
    </form>
  );
}

export default FormularioFactura;
