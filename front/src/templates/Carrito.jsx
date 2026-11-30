import { useCarrito, calcularTotal } from "../store/carrito";
import { useDivisa } from "../store/divisa";
import "./Carrito.css";
import { translate, translateProductName } from "../i18n/messages.js";

function Carrito({ onFinalizarCompra, onVolver, locale = "es" }) {
  const { items, quitarDelCarrito, cambiarCantidad } = useCarrito();
  const moneda = useDivisa((estado) => estado.moneda);
  const tasas = useDivisa((estado) => estado.tasas);
  const convertir = useDivisa((estado) => estado.convertir);
  const carritoItems = Array.isArray(items)
    ? items.filter(
        (item) =>
          item &&
          item.producto &&
          item.producto.id != null &&
          item.producto.nombre &&
          Number.isFinite(Number(item.producto.precio)) &&
          Number(item.cantidad) > 0
      )
    : [];
  const total = calcularTotal(carritoItems);

  if (carritoItems.length === 0) {
    return (
      <div className="carrito-page">
        <button className="carrito-back" onClick={onVolver}>← {translate(locale, "back")}</button>
        <section className="carrito-empty">
          <span className="carrito-empty-icon">🛒</span>
          <h2>{translate(locale, "emptyCart")}</h2>
          <p>{translate(locale, "emptyCartMessage")}</p>
        </section>
      </div>
    );
  }

  return (
    <div className="carrito-page">
      <button className="carrito-back" onClick={onVolver}>← {translate(locale, "back")}</button>
      <header className="carrito-heading">
        <h2>{translate(locale, "cart")}</h2>
      </header>

      <section className="carrito-list">
        {carritoItems.map((item) => (
          <article className="carrito-item" key={item.producto.id}>
            <img src={item.producto.imagen} alt={translateProductName(item.producto.nombre, locale)} />
            <div className="carrito-item-info">
              <p className="carrito-item-name">{translateProductName(item.producto.nombre, locale)}</p>
              <p className="carrito-item-price">{convertir(item.producto.precio).toFixed(2)} {moneda}</p>
            </div>

            <input
              className="carrito-quantity"
              type="number"
              min="1"
              value={item.cantidad}
              onChange={(e) =>
                cambiarCantidad(item.producto.id, Math.max(1, Number(e.target.value)))
              }
            />

            <button className="carrito-remove" onClick={() => quitarDelCarrito(item.producto.id)}>
              {translate(locale, "remove")}
            </button>
          </article>
        ))}
      </section>

      <section className="carrito-summary">
        <div>
          <span>{translate(locale, "total")}</span>
          <strong>{convertir(total).toFixed(2)} {moneda}</strong>
        </div>

        <button className="carrito-submit" onClick={onFinalizarCompra}>{translate(locale, "checkout")}</button>
      </section>
    </div>
  );
}

export default Carrito;