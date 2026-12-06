import { useState, useEffect, useRef } from "react";
import { fetchGraphQL } from "../services/api";
import { subirImagen } from "../services/imagenes";
import {
  formatMessage,
  localizedPath,
  translate,
  translateCategoryName,
  translateError,
  translateProductName,
} from "../i18n/messages.js";

const QUERY_DATOS = `
  query {
    productos(limite: 100) {
      id
      nombre
      precio
      imagen
      disponible
      temperatura
      claveProductoSat
      categoria {
        id
        nombre
      }
    }
    productosEliminados {
      id
      nombre
      precio
      imagen
      disponible
      temperatura
      claveProductoSat
      categoria {
        id
        nombre
      }
    }
    categorias {
      id
      nombre
    }
  }
`;

const MUTATION_CREAR = `
  mutation ($datos: ProductoInput!) {
    crearProducto(datos: $datos) {
      id
    }
  }
`;

const MUTATION_ACTUALIZAR = `
  mutation ($id: Int!, $datos: ProductoInput!) {
    actualizarProducto(id: $id, datos: $datos) {
      id
    }
  }
`;

const MUTATION_ELIMINAR = `
  mutation ($id: Int!) {
    eliminarProducto(id: $id)
  }
`;

const MUTATION_RESTAURAR = `
  mutation ($id: Int!) {
    restaurarProducto(id: $id)
  }
`;

const CLAVES_PRODUCTO_SAT = [
  ["50202300", "Non-alcoholic beverages / fresh waters"],
  ["50181900", "Bread, cookies and sweet pastries"],
  ["50192700", "Prepared meals"],
  ["50192100", "Snacks"],
  ["50201700", "Coffee and tea"],
];

const FORM_VACIO = {
  nombre: "",
  precio: "",
  imagen: "",
  categoria: "",
  disponible: true,
  temperatura: "",
  claveProductoSat: "50192700",
};

function leerUsuario() {
  try {
    return JSON.parse(localStorage.getItem("usuario") || "null");
  } catch (e) {
    return null;
  }
}

function PaginaAdminProductos({ locale = "es" }) {
  const [productos, setProductos] = useState([]);
  const [productosEliminados, setProductosEliminados] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [form, setForm] = useState(FORM_VACIO);
  const [editandoId, setEditandoId] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const [mostrarEliminados, setMostrarEliminados] = useState(false);
  const formularioRef = useRef(null);

  async function cargarDatos() {
    setCargando(true);
    setError(null);
    try {
      const data = await fetchGraphQL(QUERY_DATOS);
      setProductos(data.productos);
      setProductosEliminados(data.productosEliminados);
      setCategorias(data.categorias);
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
    } else {
      cargarDatos();
    }
  }, []);

  function cambiarCampo(campo, valor) {
    setForm({ ...form, [campo]: valor });
  }

  function desplazarAlFormulario() {
    const formulario = formularioRef.current;
    if (!formulario) return;

    const barraSuperior = document.querySelector(".topbar");
    const limiteSuperior = barraSuperior
      ? barraSuperior.getBoundingClientRect().bottom
      : 0;
    const posicion = window.scrollY + formulario.getBoundingClientRect().top - limiteSuperior - 16;

    window.scrollTo({ top: Math.max(0, posicion), behavior: "smooth" });
  }

  async function seleccionarArchivo(e) {
    const archivo = e.target.files[0];
    if (!archivo) {
      return;
    }
    setSubiendo(true);
    setError(null);
    try {
      const url = await subirImagen(archivo);
      cambiarCampo("imagen", url);
    } catch (err) {
      setError(translateError(err.message, locale));
    } finally {
      setSubiendo(false);
      e.target.value = "";
    }
  }

  function editar(producto) {
    setEditandoId(producto.id);
    setForm({
      nombre: producto.nombre,
      precio: String(producto.precio),
      imagen: producto.imagen || "",
      categoria: String(producto.categoria.id),
      disponible: producto.disponible,
      temperatura: producto.temperatura || "",
    });
    window.requestAnimationFrame(desplazarAlFormulario);
  }

  function cancelar() {
    setEditandoId(null);
    setForm(FORM_VACIO);
  }

  async function guardar() {
    if (form.nombre.trim() === "" || form.precio === "" || form.categoria === "") {
      setError(translate(locale, "productNamePriceCategoryRequired"));
      return;
    }

    const datos = {
      nombre: form.nombre.trim(),
      precio: Number(form.precio),
      imagen: form.imagen.trim() === "" ? null : form.imagen.trim(),
      categoria: Number(form.categoria),
      disponible: form.disponible,
      temperatura: form.temperatura || null,
    };

    if (editandoId === null) {
      datos.claveProductoSat = form.claveProductoSat;
    }

    setGuardando(true);
    setError(null);
    try {
      if (editandoId === null) {
        await fetchGraphQL(MUTATION_CREAR, { datos });
      } else {
        await fetchGraphQL(MUTATION_ACTUALIZAR, { id: editandoId, datos });
      }
      cancelar();
      await cargarDatos();
    } catch (err) {
      setError(translateError(err.message, locale));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(producto) {
    if (!window.confirm(formatMessage(locale, "deleteProductConfirm", {
      name: translateProductName(producto.nombre, locale),
    }))) {
      return;
    }
    setError(null);
    try {
      await fetchGraphQL(MUTATION_ELIMINAR, { id: producto.id });
      await cargarDatos();
    } catch (err) {
      setError(translateError(err.message, locale));
    }
  }

  async function restaurar(producto) {
    setError(null);
    try {
      await fetchGraphQL(MUTATION_RESTAURAR, { id: producto.id });
      await cargarDatos();
    } catch (err) {
      setError(translateError(err.message, locale));
    }
  }

  const productosVisibles = mostrarEliminados ? productosEliminados : productos;
  let contenido;
  if (cargando) {
    contenido = <p>{translate(locale, "loadingProducts")}</p>;
  } else if (productosVisibles.length === 0) {
    contenido = <p>{translate(locale, mostrarEliminados ? "noDeletedProducts" : "noProducts")}</p>;
  } else {
    contenido = (
      <div className="admin-tabla-contenedor">
        <table className="admin-tabla">
          <thead>
            <tr>
              <th scope="col">{translate(locale, "image")}</th>
              <th scope="col">{translate(locale, "name")}</th>
              <th scope="col">{translate(locale, "category")}</th>
              <th scope="col">{translate(locale, "weatherTemperature")}</th>
              <th scope="col">{translate(locale, "satProductServiceKey")}</th>
              <th scope="col">{translate(locale, "price")}</th>
              <th scope="col">{translate(locale, "available")}</th>
              <th scope="col">{translate(locale, "actions")}</th>
            </tr>
          </thead>
          <tbody>
            {productosVisibles.map((producto) => (
              <tr key={producto.id}>
                <td data-label={translate(locale, "image")}><img src={producto.imagen} alt={translateProductName(producto.nombre, locale)} /></td>
                <td data-label={translate(locale, "name")}>{translateProductName(producto.nombre, locale)}</td>
                <td data-label={translate(locale, "category")}>{translateCategoryName(producto.categoria?.nombre || "", locale)}</td>
                <td data-label={translate(locale, "weatherTemperature")}>
                  {translate(
                    locale,
                    producto.temperatura === "CALIENTE"
                      ? "warmProductWeather"
                      : producto.temperatura === "FRIO"
                        ? "coldProductWeather"
                        : "noWeatherRecommendation"
                  )}
                </td>
                <td data-label={translate(locale, "satProductServiceKey")}>{producto.claveProductoSat}</td>
                <td data-label={translate(locale, "price")}>${Number(producto.precio).toFixed(2)}</td>
                <td data-label={translate(locale, "available")}>{translate(locale, producto.disponible ? "yes" : "no")}</td>
                <td data-label={translate(locale, "actions")}>
                  <div className="admin-acciones">
                    {mostrarEliminados ? (
                      <button onClick={() => restaurar(producto)}>{translate(locale, "restore")}</button>
                    ) : (
                      <>
                        <button onClick={() => editar(producto)}>{translate(locale, "edit")}</button>
                        <button className="admin-peligro" onClick={() => eliminar(producto)}>
                          {translate(locale, "delete")}
                        </button>
                      </>
                    )}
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
      <h2>
        {editandoId === null
          ? translate(locale, "newProduct")
          : `${translate(locale, "editingProduct")} #${editandoId}`}
      </h2>

      <div ref={formularioRef} className="admin-form admin-form-estilizado admin-form-producto">
        <label>
          {translate(locale, "name")}
          <input value={form.nombre} onChange={(e) => cambiarCampo("nombre", e.target.value)} />
        </label>
        <label>
          {translate(locale, "price")}
          <input
            type="number"
            min="0"
            step="0.5"
            value={form.precio}
            onChange={(e) => cambiarCampo("precio", e.target.value)}
          />
        </label>
        <label>
          {translate(locale, "category")}
          <select value={form.categoria} onChange={(e) => cambiarCampo("categoria", e.target.value)}>
            <option value="">{translate(locale, "selectOne")}</option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>
                {translateCategoryName(categoria.nombre, locale)}
              </option>
            ))}
          </select>
        </label>
        {editandoId === null && (
          <label>
            {translate(locale, "satProductServiceKey")}
            <select
              value={form.claveProductoSat}
              onChange={(e) => cambiarCampo("claveProductoSat", e.target.value)}
              required
            >
              {CLAVES_PRODUCTO_SAT.map(([clave, descripcionEn]) => (
                <option key={clave} value={clave}>
                  {clave} — {locale === "en" ? descripcionEn : ({
                    "50202300": "Bebidas no alcohólicas / aguas frescas",
                    "50181900": "Pan, galletas y pastelitos dulces",
                    "50192700": "Platos combinados / alimentos preparados",
                    "50192100": "Aperitivos / botanas",
                    "50201700": "Café y té",
                  }[clave])}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {translate(locale, "weatherTemperature")}
          <select
            value={form.temperatura}
            onChange={(e) => cambiarCampo("temperatura", e.target.value)}
          >
            <option value="">{translate(locale, "noWeatherRecommendation")}</option>
            <option value="CALIENTE">{translate(locale, "warmProductWeather")}</option>
            <option value="FRIO">{translate(locale, "coldProductWeather")}</option>
          </select>
        </label>
        <div className="admin-producto-final">
          <div className="admin-producto-imagen">
            <label htmlFor="producto-imagen-url">{translate(locale, "imageUrl")}</label>
            <div className="admin-imagen">
              <input
                id="producto-imagen-url"
                value={form.imagen}
                onChange={(e) => cambiarCampo("imagen", e.target.value)}
              />
              <label className="admin-subir">
                {subiendo ? translate(locale, "uploading") : translate(locale, "upload")}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={seleccionarArchivo}
                  disabled={subiendo}
                  hidden
                />
              </label>
            </div>
            {form.imagen && <img src={form.imagen} alt={translate(locale, "imagePreview")} className="admin-preview" />}
          </div>
          <div className="admin-producto-controles">
            <label className="admin-disponible">
              {translate(locale, "available")}
              <input
                type="checkbox"
                checked={form.disponible}
                onChange={(e) => cambiarCampo("disponible", e.target.checked)}
              />
            </label>
            <div className="admin-acciones">
              <button
                className={editandoId === null ? "admin-crear" : undefined}
                onClick={guardar}
                disabled={guardando || subiendo}
              >
                {guardando
                  ? translate(locale, "saving")
                  : editandoId === null
                    ? translate(locale, "create")
                    : translate(locale, "saveChanges")}
              </button>
              {editandoId !== null && <button onClick={cancelar}>{translate(locale, "cancel")}</button>}
            </div>
          </div>
        </div>
      </div>

      {error && <p className="admin-error">{translate(locale, "errorPrefix")} {error}</p>}

      <h2>{translate(locale, "adminProducts")}</h2>
      <div className="admin-acciones admin-productos-vistas">
        <button
          type="button"
          aria-pressed={!mostrarEliminados}
          onClick={() => setMostrarEliminados(false)}
        >
          {translate(locale, "activeProducts")}
        </button>
        <button
          type="button"
          aria-pressed={mostrarEliminados}
          onClick={() => setMostrarEliminados(true)}
        >
          {translate(locale, "deletedProducts")}
        </button>
      </div>
      {contenido}
    </section>
  );
}

export default PaginaAdminProductos;