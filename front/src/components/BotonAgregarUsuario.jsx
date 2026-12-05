import { useState } from "react";
import { createPortal } from "react-dom";
import { translate, translateError } from "../i18n/messages.js";
import "./BotonAgregar.css";

const API_URL = "http://localhost:8000/graphql";

function BotonAgregarUsuario({ locale = "es" }) {
  const [mostrarModal, setMostrarModal] = useState(false);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  function abrir() {
    setMostrarModal(true);
  }

  function cerrar() {
    setMostrarModal(false);
    setNombre("");
    setEmail("");
    setPassword("");
    setError("");
  }

  async function guardar() {
    if (nombre.trim() === "") {
      setError(translate(locale, "userNameRequired"));
      return;
    } else if (email.trim() === "") {
      setError(translate(locale, "emailRequired"));
      return;
    } else if (password.length < 8) {
      setError(translate(locale, "passwordMustBe8Chars"));
      return;
    }

    setCargando(true);
    setError("");

    try {
      const respuesta = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `
            mutation CrearUsuario($datos: UsuarioInput!) {
              crearUsuario(datos: $datos) {
                id
                nombre
                email
                rol
              }
            }
          `,
          variables: { datos: { nombre, email, password } },
        }),
      });

      const resultado = await respuesta.json();

      if (resultado.errors) {
        setError(translateError(resultado.errors[0].message, locale));
      } else {
        cerrar();
        window.location.reload();
      }
    } catch (e) {
      setError(translate(locale, "noConnectionToServer"));
    }

    setCargando(false);
  }

  return (
    <>
      <button className="agregar-carrito" onClick={abrir}>
        {translate(locale, "addUser")}
      </button>
      {mostrarModal && createPortal(
        <div className="modal-fondo" onClick={cerrar}>
          <div
            className="modal modal-agregar-usuario"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-usuario-titulo"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="modal-titulo" id="modal-usuario-titulo">{translate(locale, "newUser")}</h2>
            <label className="modal-campo">
              <span>{translate(locale, "name")}</span>
              <input
                type="text"
                placeholder={translate(locale, "fullNamePlaceholder")}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            </label>
            <label className="modal-campo">
              <span>{translate(locale, "email")}</span>
              <input
                type="email"
                placeholder={translate(locale, "emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="modal-campo">
              <span>{translate(locale, "password")}</span>
              <input
                type="password"
                placeholder={translate(locale, "passwordMin")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && <p className="modal-error" role="alert">{error}</p>}
            <div className="modal-acciones">
              <button onClick={cerrar}>{translate(locale, "cancel")}</button>
              <button className="modal-principal" onClick={guardar} disabled={cargando}>
                {cargando ? translate(locale, "saving") : translate(locale, "save")}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default BotonAgregarUsuario;