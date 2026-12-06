import { useEffect, useState } from "react";
import { fetchGraphQL } from "../services/api";
import "./BotonAgregar.css";
import AdminConfirmacion from "./AdminConfirmacion.jsx";
import BotonFacturaAdmin from "./BotonFacturaAdmin.jsx";
import {
  formatMessage,
  localizedPath,
  translate,
  translateError,
  translateOrderStatus,
} from "../i18n/messages.js";

const QUERY_PEDIDOS_LISTOS = `
  query {
    pedidosListos(limite: 100) {
      id
      fecha
      total
      status
      usuario {
        nombre
      }
    }
  }
`;

const MUTATION_ENTREGADO = `
  mutation ($id: Int!) {
    setDelivered(id: $id)
  }
`;

function leerUsuario() {
  try {
    return JSON.parse(localStorage.getItem("usuario") || "null");
  } catch {
    return null;
  }
}

function PaginaAdminPedidosListos({ locale = "es" }) {
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [entregandoId, setEntregandoId] = useState(null);
  const [pedidoPorConfirmar, setPedidoPorConfirmar] = useState(null);

  async function cargarPedidos() {
    setCargando(true);
    setError(null);
    try {
      const data = await fetchGraphQL(QUERY_PEDIDOS_LISTOS);
      setPedidos(data.pedidosListos || []);
    } catch (err) {
      setError(translateError(err.message, locale));
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    const usuario = leerUsuario();
    if (!usuario || usuario.rol !== "ADMIN") {
      window.location.href = localizedPath("/", locale);
      return;
    }
    cargarPedidos();
  }, []);

  async function marcarEntregado(pedido) {
    setError(null);
    setEntregandoId(pedido.id);
    try {
      const resultado = await fetchGraphQL(MUTATION_ENTREGADO, { id: pedido.id });
      if (!resultado.setDelivered) {
        throw new Error(translate(locale, "couldNotMarkDelivered"));
      }
      const data = await fetchGraphQL(QUERY_PEDIDOS_LISTOS);
      setPedidos(data.pedidosListos || []);
    } catch (err) {
      setError(translateError(err.message, locale));
    } finally {
      setEntregandoId(null);
    }
  }

  function confirmarEntrega() {
    if (!pedidoPorConfirmar) return;
    const pedido = pedidoPorConfirmar;
    setPedidoPorConfirmar(null);
    marcarEntregado(pedido);
  }

  let contenido;
  if (cargando) {
    contenido = <p>{translate(locale, "loadingOrders")}</p>;
  } else if (pedidos.length === 0) {
    contenido = <p>{translate(locale, "noReadyOrders")}</p>;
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
                    <BotonFacturaAdmin pedidoId={pedido.id} locale={locale} />
                    <button
                      type="button"
                      onClick={() => setPedidoPorConfirmar(pedido)}
                      disabled={entregandoId === pedido.id}
                    >
                      {entregandoId === pedido.id
                        ? translate(locale, "updating")
                        : translate(locale, "markDelivered")}
                    </button>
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
      <h2>{translate(locale, "readyOrders")}</h2>
      {error && <p className="admin-error">{translate(locale, "errorPrefix")} {error}</p>}
      {contenido}
      <AdminConfirmacion
        open={Boolean(pedidoPorConfirmar)}
        title={translate(locale, "confirmOrderTitle")}
        message={pedidoPorConfirmar
          ? formatMessage(locale, "confirmOrderStatus", {
              id: pedidoPorConfirmar.id,
              status: translateOrderStatus("ENTREGADO", locale),
            })
          : ""}
        confirmLabel={translate(locale, "confirmAction")}
        cancelLabel={translate(locale, "cancel")}
        onClose={() => setPedidoPorConfirmar(null)}
        onConfirm={confirmarEntrega}
      />
    </section>
  );
}

export default PaginaAdminPedidosListos;
