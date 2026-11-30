import { useEffect } from "react";
import { useCarrito } from "../store/carrito";
import Carrito from "../templates/Carrito";

function PaginaCarrito({ locale = "es" }) {
  const cargarCarrito = useCarrito((estado) => estado.cargarCarrito);

  useEffect(() => {
    cargarCarrito();
  }, []);

  function finalizarCompra() {
    window.location.href = locale === "en" ? "/en/checkout/" : "/checkout/";
  }

  function volver() {
    window.location.href = locale === "en" ? "/en/" : "/";
  }

  return (
    <Carrito
      onFinalizarCompra={finalizarCompra}
      onVolver={volver}
      locale={locale}
    />
  );
}

export default PaginaCarrito;