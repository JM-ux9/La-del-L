import { useEffect } from "react";
import { useCarrito } from "../store/carrito";
import Checkout from "../templates/Checkout";

function PaginaCheckout({ locale = "es" }) {

    const cargarCarrito = useCarrito((estado) => estado.cargarCarrito);

    useEffect(() => {
        try {
            cargarCarrito();
        } catch (e) {
            console.error("Error al cargar el carrito:", e);
        }
    }, []);

    function pedidoCreado() {
        window.location.href = `${locale === "en" ? "/en" : ""}/mis-pedidos?pago=exitoso`;
    }

    function volver() {
        window.location.href = locale === "en" ? "/en/carrito" : "/carrito";
    }

    return (
        <Checkout
            onPedidoCreado={pedidoCreado}
            onVolver={volver}
            locale={locale}
        />
    );
}

export default PaginaCheckout;