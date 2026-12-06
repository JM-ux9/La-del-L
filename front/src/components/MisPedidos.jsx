import { useState, useEffect } from "react";
import { fetchGraphQL } from "../services/api";
import { useDivisa } from "../store/divisa";
import { suscribirMisPedidosActivos } from "../services/suscripciones";
import FormularioFactura from "./FormularioFactura.jsx";
import { generarYDescargarFactura } from "../services/facturas.js";
import "./MisPedidos.css";
import {
  localizedPath,
  translate,
  translateProductName,
} from "../i18n/messages.js";

const QUERY_MIS_PEDIDOS = `
  query {
    misPedidos {
      id
      fecha
      total
      status
      horaEntrega
      detalles {
        cantidad
        producto {
          nombre
        }
      }
    }
    misFacturas {
      pedidoId
      rfcReceptor
    }
  }
`;

function MisPedidos({ locale = "es" }) {
  const [pedidos, setPedidos] = useState([]);
  const [facturas, setFacturas] = useState({});
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [pedidoFacturaId, setPedidoFacturaId] = useState(null);
  const [generandoFacturaId, setGenerandoFacturaId] = useState(null);
  const [errorFactura, setErrorFactura] = useState(null);
  const moneda = useDivisa((estado) => estado.moneda);
  const tasas = useDivisa((estado) => estado.tasas);
  const convertir = useDivisa((estado) => estado.convertir);

  async function generarFactura(pedidoId, receptor) {
    setGenerandoFacturaId(pedidoId);
    setErrorFactura(null);
    try {
      const factura = await generarYDescargarFactura(pedidoId, receptor);
      setFacturas((actuales) => ({
        ...actuales,
        [pedidoId]: { rfcReceptor: factura.rfcReceptor },
      }));
      setPedidoFacturaId(null);
    } catch (err) {
      setErrorFactura({ pedidoId, message: err.message });
    } finally {
      setGenerandoFacturaId(null);
    }
  }

  async function cargarPedidos() {
    setCargando(true);
    setError(null);
    try {
      const data = await fetchGraphQL(QUERY_MIS_PEDIDOS);
      setPedidos(data.misPedidos);
      setFacturas(Object.fromEntries(
        data.misFacturas.map((factura) => [
          factura.pedidoId,
          { rfcReceptor: factura.rfcReceptor },
        ])
      ));
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    let cancelar;

    (async () => {
      await cargarPedidos();
      cancelar = suscribirMisPedidosActivos((pedido) => {
        setPedidos((prev) => {
          const excluidos = new Set(["RECHAZADO"]);
          if (excluidos.has(pedido.status)) {
            return prev.filter((p) => p.id !== pedido.id);
          }
          const idx = prev.findIndex((p) => p.id === pedido.id);
          if (idx >= 0) {
            const siguiente = [...prev];
            siguiente[idx] = pedido;
            return siguiente;
          }
          return [pedido, ...prev];
        });
      }, (err) => {
        setError(err?.message || (locale === "en" ? "Live update error" : "Error en tiempo real"));
      });
    })();

    return () => {
      if (cancelar) cancelar();
    };
  }, []);

  let contenido;
  if (cargando) {
    contenido = <p>{translate(locale, "ordersLoading")}</p>;
  } else if (error) {
    contenido = (
      <div>
        <p>Error: {error}</p>
        <button onClick={cargarPedidos}>{translate(locale, "retryOrders")}</button>
      </div>
    );
  } else if (pedidos.length === 0) {
    contenido = (
      <div>
        <p>{translate(locale, "noOrders")}</p>
        <a href={localizedPath("/", locale)}>{translate(locale, "backToCatalog")}</a>
      </div>
    );
  } else {
    contenido = (
      <ul className="lista-pedidos">
        {pedidos.map((pedido) => (
          <li className="pedido" key={pedido.id}>
            <div className="pedido-encabezado">
              <strong>{translate(locale, "order")} #{pedido.id}</strong>
              <span className={`pedido-status status-${pedido.status.toLowerCase()}`}>
                {locale === "en" ? ({
                  PAGADO: "Paid",
                  "EN PROCESO": "In progress",
                  LISTO: "Ready",
                  ENTREGADO: "Delivered",
                  CANCELADO: "Cancelled",
                  RECHAZADO: "Rejected",
                }[pedido.status] ?? pedido.status) : pedido.status}
              </span>
            </div>
            <p className="pedido-fecha">{translate(locale, "orderDate")}: {pedido.fecha}</p>
            {pedido.status === "EN PROCESO" && (
              <p className="pedido-entrega">{translate(locale, "estimatedDelivery")} {pedido.horaEntrega}</p>
            )}
            {pedido.status === "LISTO" && (
              <p className="pedido-entrega">{translate(locale, "readyForPickup")}</p>
            )}
            <ul className="pedido-detalles">
              {pedido.detalles.map((detalle, i) => (
                <li key={i}>
                  {detalle.cantidad} × {translateProductName(detalle.producto.nombre, locale)}
                </li>
              ))}
            </ul>
            <p className="pedido-total">{translate(locale, "total")}: {convertir(pedido.total).toFixed(2)} {moneda}</p>
            {["PAGADO", "EN PROCESO", "LISTO", "ENTREGADO"].includes(pedido.status) && (
              <div className="pedido-factura">
                {facturas[pedido.id]?.rfcReceptor?.toUpperCase() === "XAXX010101000" ? (
                  <button
                    type="button"
                    disabled
                    title={translate(locale, "publicInvoiceBelongsToStore")}
                  >
                    {translate(locale, "publicInvoiceBelongsToStore")}
                  </button>
                ) : facturas[pedido.id] ? (
                  <button
                    type="button"
                    disabled={generandoFacturaId === pedido.id}
                    onClick={() => generarFactura(pedido.id)}
                  >
                    {generandoFacturaId === pedido.id
                      ? translate(locale, "generatingInvoice")
                      : translate(locale, "downloadInvoice")}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-expanded={pedidoFacturaId === pedido.id}
                      onClick={() => {
                        setErrorFactura(null);
                        setPedidoFacturaId(pedidoFacturaId === pedido.id ? null : pedido.id);
                      }}
                    >
                      {translate(locale, "requestInvoice")}
                    </button>
                    {pedidoFacturaId === pedido.id && (
                      <>
                        {errorFactura?.pedidoId === pedido.id && (
                          <p className="factura-error" role="alert">{errorFactura.message}</p>
                        )}
                        <FormularioFactura
                          locale={locale}
                          disabled={generandoFacturaId === pedido.id}
                          onSubmit={(receptor) => generarFactura(pedido.id, receptor)}
                        />
                      </>
                    )}
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="mis-pedidos">
      <a className="miPedido-back" href={localizedPath("/", locale)}>← {translate(locale, "back")}</a>
      <h2>{translate(locale, "orders")}</h2>
      {contenido}
    </section>
  );
}

export default MisPedidos;