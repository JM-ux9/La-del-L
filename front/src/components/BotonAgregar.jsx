import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useCarrito } from "../store/carrito";
import "./BotonAgregar.css";
import { translate, translateProductName } from "../i18n/messages.js";

function BotonAgregar({ producto, locale = "es" }) {
  const agregarAlCarrito = useCarrito((estado) => estado.agregarAlCarrito);
  const cargarCarrito = useCarrito((estado) => estado.cargarCarrito);
  const [mostrarModal, setMostrarModal] = useState(false);

  useEffect(() => {
    cargarCarrito();
  }, []);

  function agregar() {
    if (producto.disponible === false) return;
    agregarAlCarrito(producto, 1);
    setMostrarModal(true);
  }

  function cerrar() {
    setMostrarModal(false);
  }

  function irAlCarrito() {
    window.location.href = locale === "en" ? "/en/carrito" : "/carrito";
  }

  if (producto.disponible === false) {
    return <p className="producto-agotado" role="status">{translate(locale, "soldOut")}</p>;
  }

  return (
    <>
      <button className="agregar-carrito" onClick={agregar} disabled={mostrarModal}>
        {translate(locale, "addToCart")}
      </button>
      {mostrarModal && createPortal(
        <div className="modal-fondo" onClick={cerrar}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <p className="modal-titulo">{translate(locale, "addedToCart")}</p>
            <p>{translateProductName(producto.nombre, locale)} {translate(locale, "addedMessage")}</p>
            <div className="modal-acciones">
              <button onClick={cerrar}>{translate(locale, "keepShopping")}</button>
              <button className="modal-principal" onClick={irAlCarrito}>{translate(locale, "goToCart")}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default BotonAgregar;