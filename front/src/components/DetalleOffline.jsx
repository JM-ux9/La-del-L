import { useState, useEffect } from "react";
import AgregarDetalle from "./AgregarDetalle.jsx";
import {
  localizedPath,
  translate,
  translateCategoryName,
  translateProductName,
} from "../i18n/messages.js";

function DetalleOffline() {
  const [producto, setProducto] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [locale, setLocale] = useState("es");

  async function cargarProducto() {
    const ruta = window.location.pathname;
    const idioma = ruta === "/en" || ruta.startsWith("/en/") ? "en" : "es";
    setLocale(idioma);
    document.documentElement.lang = idioma;
    document.title = `${translate(idioma, "offlineProductTitle")} | Café del L`;
    const partes = ruta.split("/").filter((parte) => parte !== "");
    const id = partes[partes.length - 1];

    try {
      const respuesta = await fetch("/productos.json");
      const productos = await respuesta.json();
      const encontrado = productos.find((p) => String(p.id) === id);
      if (encontrado) {
        setProducto(encontrado);
        document.title = `${translateProductName(encontrado.nombre, idioma)} | Café del L`;
      }
    } catch (err) {
      setProducto(null);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarProducto();
  }, []);

  if (cargando) {
    return <p className="detalle-producto-inner">{translate(locale, "offlineLoadingProduct")}</p>;
  } else if (!producto) {
    return (
      <section className="detalle-producto">
        <div className="detalle-producto-inner">
          <a className="detalle-producto-back" href={localizedPath("/", locale)}>← {translate(locale, "back")}</a>
          <p>{translate(locale, "offlineProductMissing")}</p>
        </div>
      </section>
    );
  }

  const precio = Number(producto.precio);
  const precioFormateado = new Intl.NumberFormat(locale === "en" ? "en-US" : "es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(precio);

  return (
    <section className="detalle-producto">
      <div className="detalle-producto-inner">
        <a
          className="detalle-producto-back"
          href={localizedPath(`/categorias/${producto.categoria.id}`, locale)}
        >
          ← {translate(locale, "back")}
        </a>

        <article className="detalle-producto-card">
          <figure className="detalle-producto-media">
            <img
              src={producto.imagen}
              alt={translateProductName(producto.nombre, locale)}
              width="500"
              height="500"
              style={{ width: "100%", aspectRatio: "1 / 1", objectFit: "cover" }}
            />
          </figure>

          <div className="detalle-producto-info">
            <p className="detalle-producto-kicker">
              {translateCategoryName(producto.categoria.nombre, locale)}
            </p>
            <h2>{translateProductName(producto.nombre, locale)}</h2>
            <p className="detalle-producto-precio">
              {Number.isFinite(precio) ? precioFormateado : translate(locale, "priceUnavailable")}
            </p>

            {producto.disponible ? (
              <AgregarDetalle producto={producto} locale={locale} />
            ) : (
              <p className="detalle-producto-agotado">{translate(locale, "unavailable")}</p>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}

export default DetalleOffline;