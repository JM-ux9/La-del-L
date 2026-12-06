import { useEffect, useState } from "react";
import { fetchGraphQL } from "../services/api";
import BotonFacturaAdmin from "./BotonFacturaAdmin.jsx";
import {
  localizedPath,
  translate,
  translateError,
  translateOrderStatus,
} from "../i18n/messages.js";

const QUERY_PEDIDOS_ENTREGADOS = `
  query {
    pedidosEntregados(limite: 100) {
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

function leerUsuario() {
  try {
    return JSON.parse(localStorage.getItem("usuario") || "null");
  } catch {
    return null;
  }
}

function PaginaAdminPedidosEntregados({ locale = "es" }) {
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const usuario = leerUsuario();
    if (!usuario || usuario.rol !== "ADMIN") {
      window.location.href = localizedPath("/", locale);
      return;
    }

    async function cargarPedidos() {
      setError(null);
      try {
        const data = await fetchGraphQL(QUERY_PEDIDOS_ENTREGADOS);
        setPedidos(data.pedidosEntregados);
      } catch (err) {
        setError(translateError(err.message, locale));
      } finally {
        setCargando(false);
      }
    }

    cargarPedidos();
  }, []);

  let contenido;
  if (cargando) {
    contenido = <p>{translate(locale, "loadingOrders")}</p>;
  } else if (pedidos.length === 0) {
    contenido = <p>{translate(locale, "noDeliveredOrders")}</p>;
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
                <td data-label={translate(locale, "customer")}>{pedido.usuario?.nombre || "—"}</td>
                <td data-label={translate(locale, "total")}>${Number(pedido.total).toFixed(2)}</td>
                <td data-label={translate(locale, "status")}>{translateOrderStatus(pedido.status, locale)}</td>
                <td data-label={translate(locale, "actions")}>
                  <div className="admin-acciones">
                    <BotonFacturaAdmin pedidoId={pedido.id} locale={locale} />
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
      <h2>{translate(locale, "deliveredOrders")}</h2>
      {error && <p className="admin-error">{translate(locale, "errorPrefix")} {error}</p>}
      {contenido}
    </section>
  );
}

export default PaginaAdminPedidosEntregados;
