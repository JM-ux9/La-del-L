import { useState, useEffect } from "react";
import { fetchGraphQL } from "../services/api";
import { createPortal } from "react-dom";
import { suscribirPedidosEnVivo } from "../services/suscripciones";
import { generarYDescargarFactura } from "../services/facturas.js";
import "./BotonAgregar.css";
import AdminConfirmacion from "./AdminConfirmacion.jsx";
import {
  formatMessage,
  localizedPath,
  translate,
  translateError,
  translateOrderStatus,
  translateProductName,
} from "../i18n/messages.js";

const QUERY_DATOS = `
  query {
    pedidosPagados(limite: 100) {
      id
      fecha
      total
      status
      horaEntrega
      usuario {
        nombre
        email
      }
      detalles {
        id
        cantidad
        importe
        producto {
          nombre
        }
      }
    }
  }
`;

const MUTATION_EN_PROCESO = `
  mutation ($id: Int!, $minutos: Int) {
    setInProgress(id: $id, minutos: $minutos)
  }
`;

const MUTATION_LISTO = `
  mutation ($id: Int!) {
    setReady(id: $id)
  }
`;

const MUTATION_ENTREGADO = `
  mutation ($id: Int!) {
    setDelivered(id: $id)
  }
`;

const MUTATION_CANCELADO = `
  mutation ($id: Int!) {
    setCanceled(id: $id)
  }
`;

const MUTATION_FACTURAS_ULTIMO_MES = `
  mutation {
    generarFacturasUltimoMes(soloUsuarioActual: false) {
      id
    }
  }
`;

function leerUsuario() {
  try {
    return JSON.parse(localStorage.getItem("usuario") || "null");
  } catch (e) {
    return null;
  }
}

function PaginaAdminPedidos({ locale = "es" }) {
  const [pedidos, setPedidos] = useState([]);
  const [abiertoId, setAbiertoId] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [minutos, setMinutos] = useState({});
  const [confirmacion, setConfirmacion] = useState(null);
  const [generandoFacturaId, setGenerandoFacturaId] = useState(null);
  const [generandoLote, setGenerandoLote] = useState(false);
  const [facturasMensaje, setFacturasMensaje] = useState(null);

  async function cargarDatos() {
    setCargando(true);
    setError(null);
    try {
      const data = await fetchGraphQL(QUERY_DATOS);
      setPedidos(data.pedidosPagados);
    } catch (err) {
      setError(translateError(err.message, locale));
    } finally {
      setCargando(false);
    }
  }

  async function recargarDatos() {
    try {
      const data = await fetchGraphQL(QUERY_DATOS);
      setPedidos(data.pedidosPagados);
    } catch (err) {
      setError(translateError(err.message, locale));
    }
  }

  useEffect(() => {
    const usuario = leerUsuario();
    if (!usuario || usuario.rol !== "ADMIN") {
      window.location.href = localizedPath("/", locale);
      return;
    }

    let cancelar;

    (async () => {
      await cargarDatos();
      cancelar = suscribirPedidosEnVivo((pedido) => {
        setPedidos((prev) => {
          if (pedido.status !== "PAGADO") {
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
        console.error('Error subscription:', err);
        setError(translateError(err?.message || "Error en tiempo real", locale));
      });
    })();

    return () => {
      if (cancelar) cancelar();
    };
  }, []);

  function verDetalle(pedido) {
    setAbiertoId(pedido.id);
  }

  function cerrarDetalle() {
    setAbiertoId(null);
  }

  function solicitarCambioStatus(pedido, mutation, status) {
    setConfirmacion({ pedido, mutation, status });
  }

  async function cambiarStatus(pedido, mutation) {
    setError(null);
    try {
      await fetchGraphQL(mutation, {
        id: pedido.id,
        minutos: minutos[pedido.id] ? Number(minutos[pedido.id]) : null,
      });
      await recargarDatos();
    } catch (err) {
      setError(translateError(err.message, locale));
    }
  }

  async function generarFactura(pedidoId) {
    setGenerandoFacturaId(pedidoId);
    setError(null);
    try {
      await generarYDescargarFactura(pedidoId);
    } catch (err) {
      setError(translateError(err.message, locale));
    } finally {
      setGenerandoFacturaId(null);
    }
  }

  async function generarFacturasDelMes() {
    setGenerandoLote(true);
    setError(null);
    setFacturasMensaje(null);
    try {
      const data = await fetchGraphQL(MUTATION_FACTURAS_ULTIMO_MES);
      setFacturasMensaje(formatMessage(locale, "invoicesGenerated", {
        count: data.generarFacturasUltimoMes.length,
      }));
    } catch (err) {
      setError(translateError(err.message, locale));
    } finally {
      setGenerandoLote(false);
    }
  }

  function confirmarCambioStatus() {
    if (!confirmacion) return;
    const pendiente = confirmacion;
    setConfirmacion(null);
    cambiarStatus(pendiente.pedido, pendiente.mutation);
  }

  function botonesStatus(pedido) {
    if (pedido.status === "PAGADO") {
      return (
        <>
          <select
            className="admin-selector-tiempo"
            value={minutos[pedido.id] || ""}
            aria-label={translate(locale, "preparationTime")}
            onChange={(e) => setMinutos({ ...minutos, [pedido.id]: e.target.value })}
          >
            <option value="">{translate(locale, "defaultPreparationTime")}</option>
            <option value="20">{translate(locale, "minutes").replace("{count}", "20")}</option>
            <option value="25">{translate(locale, "minutes").replace("{count}", "25")}</option>
            <option value="30">{translate(locale, "minutes").replace("{count}", "30")}</option>
          </select>
          <button onClick={() => solicitarCambioStatus(pedido, MUTATION_EN_PROCESO, "EN PROCESO")}>
            {translate(locale, "startProgress")}
          </button>
          <button className="admin-peligro" onClick={() => solicitarCambioStatus(pedido, MUTATION_CANCELADO, "CANCELADO")}>
            {translate(locale, "cancelOrder")}
          </button>
        </>
      );
    } else if (pedido.status === "PENDIENTE") {
      return (
        <>
          <button onClick={() => solicitarCambioStatus(pedido, MUTATION_EN_PROCESO, "EN PROCESO")}>
            {translate(locale, "startProgress")}
          </button>
          <button className="admin-peligro" onClick={() => solicitarCambioStatus(pedido, MUTATION_CANCELADO, "CANCELADO")}>
            {translate(locale, "cancelOrder")}
          </button>
        </>
      );
    } else if (pedido.status === "EN PROCESO") {
      return (
        <>
          <button onClick={() => solicitarCambioStatus(pedido, MUTATION_LISTO, "LISTO")}>
            {translate(locale, "markReady")}
          </button>
          <button className="admin-peligro" onClick={() => solicitarCambioStatus(pedido, MUTATION_CANCELADO, "CANCELADO")}>
            {translate(locale, "cancelOrder")}
          </button>
        </>
      );
    } else if (pedido.status === "LISTO") {
      return (
        <button onClick={() => solicitarCambioStatus(pedido, MUTATION_ENTREGADO, "ENTREGADO")}>
          {translate(locale, "markDelivered")}
        </button>
      );
    } else {
      return null;
    }
  }

  const pedidoAbierto = (pedidos || []).find((pedido) => pedido.id === abiertoId);

  let contenido;
  if (cargando) {
    contenido = <p>{translate(locale, "loadingOrders")}</p>;
  } else if (pedidos.length === 0) {
    contenido = <p>{translate(locale, "noPaidOrders")}</p>;
  } else {
    contenido = (
      <div className="admin-tabla-contenedor">
        <table className="admin-tabla">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">{translate(locale, "date")}</th>
              <th scope="col">{translate(locale, "customer")}</th>
              <th scope="col">{translate(locale, "total")}</th>
              <th scope="col">{translate(locale, "status")}</th>
              <th scope="col">{translate(locale, "actions")}</th>
            </tr>
          </thead>
          <tbody>
            {pedidos.map((pedido) => (
              <tr key={pedido.id}>
                <td data-label="#">{pedido.id}</td>
                <td data-label={translate(locale, "date")}>{pedido.fecha}</td>
                <td data-label={translate(locale, "customer")}>{pedido.usuario ? pedido.usuario.nombre : "—"}</td>
                <td data-label={translate(locale, "total")}>${Number(pedido.total).toFixed(2)}</td>
                <td data-label={translate(locale, "status")}>{translateOrderStatus(pedido.status, locale)}</td>
                <td data-label={translate(locale, "actions")}>
                  <div className="admin-acciones">
                    <button onClick={() => verDetalle(pedido)}>{translate(locale, "view")}</button>
                    <button
                      type="button"
                      disabled={generandoFacturaId === pedido.id}
                      onClick={() => generarFactura(pedido.id)}
                    >
                      {generandoFacturaId === pedido.id
                        ? translate(locale, "generatingInvoice")
                        : translate(locale, "generatePublicInvoice")}
                    </button>
                    {botonesStatus(pedido)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section className="admin-pagina">
      {error && <p className="admin-error">{translate(locale, "errorPrefix")} {error}</p>}

      <div className="admin-titulo-facturas">
        <h2>{translate(locale, "paidOrders")}</h2>
        <button type="button" onClick={generarFacturasDelMes} disabled={generandoLote}>
          {generandoLote
            ? translate(locale, "generatingInvoices")
            : translate(locale, "generateInvoicesLastMonth")}
        </button>
      </div>
      {facturasMensaje && <p role="status">{facturasMensaje}</p>}
      {contenido}

      {pedidoAbierto && createPortal(
        <div className="modal-fondo" onClick={cerrarDetalle}>
          <div className="modal modal-detalle" onClick={(e) => e.stopPropagation()}>
            <p className="modal-titulo">{translate(locale, "orderDetails")} #{pedidoAbierto.id}</p>
            <p>
              {pedidoAbierto.usuario ? `${pedidoAbierto.usuario.nombre} (${pedidoAbierto.usuario.email})` : "—"}
            </p>
            <p>{pedidoAbierto.fecha} · {translateOrderStatus(pedidoAbierto.status, locale)}</p>
            <p>{translate(locale, "delivery")}: {pedidoAbierto.horaEntrega}</p>
            <div className="admin-tabla-contenedor">
              <table className="admin-tabla">
                <thead>
                  <tr>
                    <th scope="col">{translate(locale, "product")}</th>
                    <th scope="col">{translate(locale, "quantity")}</th>
                    <th scope="col">{translate(locale, "amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pedidoAbierto.detalles.map((detalle) => (
                    <tr key={detalle.id}>
                      <td data-label={translate(locale, "product")}>{detalle.producto ? translateProductName(detalle.producto.nombre, locale) : "—"}</td>
                      <td data-label={translate(locale, "quantity")}>{detalle.cantidad}</td>
                      <td data-label={translate(locale, "amount")}>${Number(detalle.importe).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p><strong>{translate(locale, "total")}: ${Number(pedidoAbierto.total).toFixed(2)}</strong></p>
            <div className="modal-acciones">
              <button onClick={cerrarDetalle}>{translate(locale, "close")}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
      <AdminConfirmacion
        open={Boolean(confirmacion)}
        title={translate(locale, "confirmOrderTitle")}
        message={confirmacion
          ? formatMessage(locale, "confirmOrderStatus", {
              id: confirmacion.pedido.id,
              status: translateOrderStatus(confirmacion.status, locale),
            })
          : ""}
        confirmLabel={translate(locale, "confirmAction")}
        cancelLabel={translate(locale, "cancel")}
        danger={confirmacion?.status === "CANCELADO"}
        onClose={() => setConfirmacion(null)}
        onConfirm={confirmarCambioStatus}
      />
    </section>
  );
}

export default PaginaAdminPedidos;