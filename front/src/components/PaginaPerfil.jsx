import { useState } from "react";
import { fetchGraphQL } from "../services/api";
import { localizedPath, translate, translateError } from "../i18n/messages.js";
import "./PaginaPerfil.css";

function leerUsuario() {
  try {
    return JSON.parse(localStorage.getItem("usuario") || "null");
  } catch (e) {
    return null;
  }
}

function PaginaPerfil({ locale = "es" }) {
  const usuario = leerUsuario();
  const [nuevoNombre, setNuevoNombre] = useState(usuario?.nombre || "");
  const [email, setEmail] = useState(usuario?.email || "");
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const [mostrarError, setMostrarError] = useState(false);
  const [mensajeError, setMensajeError] = useState("");
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);

  function volver() {
    window.location.href = localizedPath("/", locale);
  }

  async function guardarNombre() {
    if (!nuevoNombre.trim()) return;
    setEnviando(true);
    setMostrarError(false);
    try {
      await fetchGraphQL(
        `mutation($name: String!) { updateUsuario(name: $name) }`,
        { name: nuevoNombre.trim() }
      );
      const actualizado = JSON.parse(localStorage.getItem("usuario") || "null");
      if (actualizado) {
        actualizado.nombre = nuevoNombre.trim();
        localStorage.setItem("usuario", JSON.stringify(actualizado));
      }
      setMostrarConfirmacion(true);
    } catch (err) {
      setMostrarError(true);
      setMensajeError(translateError(err.message, locale));
    } finally {
      setEnviando(false);
    }
  }

  async function cambiarContrasenia() {
    if (nueva !== confirmar) {
      setMostrarError(true);
      setMensajeError(translate(locale, "passwordsMismatch"));
      return;
    }
    if (nueva.length < 8) {
      setMostrarError(true);
      setMensajeError(translate(locale, "passwordMustBe8Chars"));
      return;
    }
    setEnviando(true);
    setMostrarError(false);
    try {
      await fetchGraphQL(
        `mutation($pswd: String!, $newPswd: String!) { resetPassword(pswd: $pswd, newPswd: $newPswd) }`,
        { pswd: actual, newPswd: nueva }
      );
      setActual("");
      setNueva("");
      setConfirmar("");
      setMostrarConfirmacion(true);
    } catch (err) {
      setMostrarError(true);
      setMensajeError(
        err.message === "Credenciales inválidas"
          ? translate(locale, "incorrectCurrentPassword")
          : translateError(err.message, locale)
      );
    } finally {
      setEnviando(false);
    }
  }

  if (!usuario) {
    return (
      <section className="perfil-page">
        <a className="miPedido-back" href={localizedPath("/", locale)}>← {translate(locale, "back")}</a>
        <h2>{translate(locale, "profile")}</h2>
        <p>{translate(locale, "userInfoUnavailable")}</p>
        <button className="perfil-volver" onClick={volver}>{translate(locale, "goHome")}</button>
      </section>
    );
  }

  function cerrarConfirmacion() {
    setMostrarConfirmacion(false);
  }

  function cerrarError() {
    setMostrarError(false);
  }

  return (
    <>
      <section className="perfil-page">
      <a className="miPedido-back" href={localizedPath("/", locale)}>← {translate(locale, "back")}</a>
      <h2>{translate(locale, "profile")}</h2>

      <div className="perfil-panel">
        <div className="perfil-campo">
          <span>{translate(locale, "name")}</span>
          <input
            type="text"
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            placeholder={usuario.nombre || ""}
            aria-label={translate(locale, "name")}
          />
        </div>
        <button className="perfil-boton" onClick={guardarNombre} disabled={enviando}>
          {enviando ? translate(locale, "saving") : translate(locale, "saveName")}
        </button>

        <div className="perfil-divisor"></div>

        <div className="perfil-campo">
          <span>{translate(locale, "email")}</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={usuario.email || ""}
            aria-label={translate(locale, "email")}
            disabled
          />
        </div>

        <div className="perfil-divisor"></div>

        <div className="perfil-campo">
          <span>{translate(locale, "currentPassword")}</span>
          <input
            type="password"
            value={actual}
            onChange={(e) => setActual(e.target.value)}
            placeholder="••••••••"
            aria-label={translate(locale, "currentPassword")}
          />
        </div>
        <div className="perfil-campo">
          <span>{translate(locale, "newPassword")}</span>
          <input
            type="password"
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
            placeholder={translate(locale, "passwordMin")}
            aria-label={translate(locale, "newPassword")}
          />
        </div>
        <div className="perfil-campo">
          <span>{translate(locale, "confirmNewPassword")}</span>
          <input
            type="password"
            value={confirmar}
            onChange={(e) => setConfirmar(e.target.value)}
            placeholder="••••••••"
            aria-label={translate(locale, "confirmNewPassword")}
          />
        </div>
        <button className="perfil-boton" onClick={cambiarContrasenia} disabled={enviando}>
          {enviando ? translate(locale, "changing") : translate(locale, "changePassword")}
        </button>
      </div>
    </section>

    {mostrarConfirmacion && (
      <div className="perfil-confirmacion-backdrop" onClick={cerrarConfirmacion}>
        <div className="perfil-confirmacion" onClick={(e) => e.stopPropagation()}>
          <div className="perfil-confirmacion-logo">
            <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="100" cy="100" r="80" fill="#2f7d32" />
              <path d="M 70 100 L 90 120 L 130 80" stroke="#FFF8E7" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none" />
            </svg>
          </div>
          <p className="perfil-confirmacion-mensaje">{translate(locale, "changesSaved")}</p>
          <button className="perfil-confirmacion-boton" type="button" onClick={cerrarConfirmacion}>{translate(locale, "accept")}</button>
        </div>
      </div>
    )}
    {mostrarError && (
      <div className="perfil-error-backdrop" onClick={cerrarError}>
        <div className="perfil-error" onClick={(e) => e.stopPropagation()}>
          <div className="perfil-error-logo">
            <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="100" cy="100" r="80" fill="#9b3d2c" />
              <path d="M 70 70 L 130 130" stroke="#FFF8E7" stroke-width="10" stroke-linecap="round" fill="none" />
              <path d="M 130 70 L 70 130" stroke="#FFF8E7" stroke-width="10" stroke-linecap="round" fill="none" />
            </svg>
          </div>
          <p className="perfil-error-mensaje">{mensajeError}</p>
          <button className="perfil-error-boton" type="button" onClick={cerrarError}>{translate(locale, "accept")}</button>
        </div>
      </div>
    )}
    </>
    );
  }

export default PaginaPerfil;

