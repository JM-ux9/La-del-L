import { useEffect, useState } from "react";
import { fetchGraphQL } from "../services/api";
import {
  localizedPath,
  translate,
  translateCategoryName,
  translateError,
  translateProductName,
} from "../i18n/messages.js";
import "./chart.css";

const QUERY_PRODUCTOS = `
  query {
    productosMasVendidos(limite: 10) {
      productoId
      nombre
      cantidadVendida
      totalVendido
    }
  }
`;

const QUERY_VENTAS = `
  query {
    ventasSemana {
      fecha
      total
      pedidos
    }
  }
`;

const QUERY_CATEGORIAS = `
  query {
    categoriasMasVendidas {
      categoriaId
      nombre
      cantidadVendida
      totalVendido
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

function PaginaDashboard({ locale = "es" }) {
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [intervalo, setIntervalo] = useState("semana");

  async function cargarDatos() {
    setCargando(true);
    setError(null);
    try {
      const productosData = await fetchGraphQL(QUERY_PRODUCTOS);
      setProductos(productosData.productosMasVendidos || []);

      const ventasQuery = intervalo === "mes"
        ? `query { ventasMes { fecha total pedidos } }`
        : `query { ventasSemana { fecha total pedidos } }`;
      const ventasData = await fetchGraphQL(ventasQuery);
      setVentas(intervalo === "mes" ? (ventasData.ventasMes || []) : (ventasData.ventasSemana || []));

      const categoriasData = await fetchGraphQL(QUERY_CATEGORIAS);
      setCategorias(categoriasData.categoriasMasVendidas || []);
    } catch (err) {
      setError(translateError(err.message, locale));
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarDatos();
  }, [intervalo]);

  const valorMaximo = (items, campo) => {
    if (items.length === 0) return 1;
    return Math.max(...items.map((item) => item[campo]));
  };

  const anchoBarra = (valor, maximo) => {
    if (maximo === 0) return 0;
    return (valor / maximo) * 100;
  };

  const altoBarra = (valor, maximo) => {
    if (maximo === 0) return 0;
    return (valor / maximo) * 100;
  };

  if (!leerUsuario() || leerUsuario().rol !== "ADMIN") {
    return (
      <section className="pagina-dashboard">
        <div className="dashboard-acceso-restringido">
          <h2>{translate(locale, "restrictedAccess")}</h2>
          <p>{translate(locale, "adminsOnly")}</p>
          <a href={localizedPath("/", locale)}>{translate(locale, "backToHome")}</a>
        </div>
      </section>
    );
  }

  if (cargando) {
    return (
      <section className="pagina-dashboard">
        <p>{translate(locale, "loading")}</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="pagina-dashboard">
        <p>{translate(locale, "errorPrefix")} {error}</p>
        <button onClick={cargarDatos}>{translate(locale, "retry")}</button>
      </section>
    );
  }

  const maxProductos = valorMaximo(productos, "cantidadVendida");
  const maxVentas = valorMaximo(ventas, "total");
  const maxCategorias = valorMaximo(categorias, "cantidadVendida");

  return (
    <section className="pagina-dashboard">
      <a className="dashboard-back" href={localizedPath("/", locale)} style={{marginLeft: "1rem"}}>
        ← {translate(locale, "back")}
      </a>
      <h2 className="tituloDashboard">{translate(locale, "dashboard")}</h2>
      <div className="chart-container">
        <div className="chart-section">
          <h3>{translate(locale, "topSellingProducts")}</h3>
          <div className="chart-bars">
            {productos.length === 0 ? (
              <p className="chart-empty">{translate(locale, "noData")}</p>
            ) : (
              productos.map((producto) => (
                <div className="chart-bar" key={producto.productoId}>
                  <span className="chart-label">{translateProductName(producto.nombre, locale)}</span>
                  <div className="chart-bar-body">
                    <div
                      className="chart-bar-fill"
                      style={{ width: `${anchoBarra(producto.cantidadVendida, maxProductos)}%` }}
                    >
                      <span className="chart-value">{producto.cantidadVendida}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="chart-section">
          <h3>{translate(locale, "topSellingCategories")}</h3>
          <div className="chart-bars">
            {categorias.length === 0 ? (
              <p className="chart-empty">{translate(locale, "noData")}</p>
            ) : (
              categorias.map((categoria) => (
                <div className="chart-bar" key={categoria.categoriaId}>
                  <span className="chart-label">{translateCategoryName(categoria.nombre, locale)}</span>
                  <div className="chart-bar-body">
                    <div
                      className="chart-bar-fill"
                      style={{ width: `${anchoBarra(categoria.cantidadVendida, maxCategorias)}%` }}
                    >
                      <span className="chart-value">{categoria.cantidadVendida}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="chart-section">
          <h3>{translate(locale, "salesByTime")}</h3>
          <div className="intervalo-selector">
            <button
              className={`intervalo-btn ${intervalo === "semana" ? "activo" : ""}`}
              onClick={() => setIntervalo("semana")}
            >
              {translate(locale, "week")}
            </button>
            <button
              className={`intervalo-btn ${intervalo === "mes" ? "activo" : ""}`}
              onClick={() => setIntervalo("mes")}
            >
              {translate(locale, "month")}
            </button>
          </div>
          {intervalo === "mes" ? (
            <div className="chart-vertical-wrapper">
              <div className="chart-vertical-container">
              {ventas.length === 0 ? (
                <p className="chart-empty">{translate(locale, "noData")}</p>
              ) : (
                ventas.map((venta, index) => (
                  <div className="chart-vertical-bar" key={venta.fecha}>
                  <div className="chart-vertical-body">
                    <div
                      className="chart-vertical-fill"
                      style={{ height: `${altoBarra(venta.total, maxVentas)}%` }}
                    >
                      {venta.total > 0 && (
                        <span className="chart-vertical-value">
                          ${venta.total.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="chart-vertical-label">
                    {index % 2 === 0 ? venta.fecha.slice(5) : ""}
                  </span>
                </div>
                ))
              )}
            </div>
          </div>
          ) : (
            <div className="chart-bars">
              {ventas.length === 0 ? (
                <p className="chart-empty">{translate(locale, "noData")}</p>
              ) : (
                ventas.map((venta) => (
                  <div className="chart-bar" key={venta.fecha}>
                    <span className="chart-label">{venta.fecha}</span>
                    <div className="chart-bar-body">
                      <div
                        className="chart-bar-fill"
                        style={{ width: `${anchoBarra(venta.total, maxVentas)}%` }}
                      >
                        <span className="chart-value">${venta.total.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default PaginaDashboard;
