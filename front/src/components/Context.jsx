import "./Context.css";
import SelectorDivisa from "./SelectorDivisa.jsx";

function Context({ locale = "es" }) {
  return (
    <section className="context-banner">
      <p>
        {locale === "en" ? (
          <>
            Buy a <span>cinnamon roll</span> and get a free Mollepizza with promo code{" "}
            <span className="aurora-text2">KEGOVC</span>!
          </>
        ) : (
          <>
            ¡En la compra de un <span>rol de canela</span>, llévate una Mollepizza de regalo
            con el código promocional <span className="aurora-text2">KEGOVC</span>!
          </>
        )}
      </p>
      <SelectorDivisa locale={locale} />
    </section>
  );
}

export default Context;