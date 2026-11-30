import { useEffect } from "react";
import { useCarrito } from "../store/carrito";
import { translate } from "../i18n/messages.js";

function ContadorCarrito({ locale = "es" }) {
  const items = useCarrito((estado) => estado.items);
  const cargarCarrito = useCarrito((estado) => estado.cargarCarrito);

  useEffect(() => {
    cargarCarrito();
  }, []);

  const totalItems = items.reduce((acc, item) => acc + item.cantidad, 0);

  return (
    <button
      aria-label={`${translate(locale, "cart")} (${totalItems})`}
      onClick={() => (window.location.href = locale === "en" ? "/en/carrito" : "/carrito")}
    >
      🛒 ({totalItems})
    </button>
  );
}

export default ContadorCarrito;