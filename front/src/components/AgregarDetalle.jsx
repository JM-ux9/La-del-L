import { useState, useEffect } from "react";
import { useCarrito } from "../store/carrito";
import { translate } from "../i18n/messages.js";

function AgregarDetalle({ producto, locale = "es" }) {
  const agregarAlCarrito = useCarrito((estado) => estado.agregarAlCarrito);
  const cargarCarrito = useCarrito((estado) => estado.cargarCarrito);
  const [cantidad, setCantidad] = useState(1);

  useEffect(() => {
    cargarCarrito();
  }, []);

  function agregar() {
    if (producto.disponible === false) return;
    agregarAlCarrito(producto, cantidad);
    window.location.href = locale === "en" ? "/en/carrito" : "/carrito";
  }

  return (
    <div className="acciones">
      <label htmlFor="cantidad">{translate(locale, "quantity")}</label>
      <input
        id="cantidad"
        type="number"
        min="1"
        value={cantidad}
        onChange={(e) => setCantidad(Number(e.target.value))}
      />
      <button onClick={agregar}>{translate(locale, "addToCart")}</button>
    </div>
  );
}

export default AgregarDetalle;