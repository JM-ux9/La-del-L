import { useDivisa } from "../store/divisa";
import { translate } from "../i18n/messages.js";

function SelectorDivisa({ locale = "es" }) {
  const moneda = useDivisa((estado) => estado.moneda);
  const establecerMoneda = useDivisa((estado) => estado.establecerMoneda);

  return (
    <label className="selector-divisa-label">
      {translate(locale, "selectCurrency")}
      <select
        className="selector-divisa"
        value={moneda}
        onChange={(evento) => establecerMoneda(evento.target.value)}
      >
        <option value="MXN">MXN</option>
        <option value="USD">USD</option>
        <option value="EUR">EUR</option>
      </select>
    </label>
  );
}

export default SelectorDivisa;