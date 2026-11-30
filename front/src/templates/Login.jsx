import { useState } from "react";
import { fetchGraphQL } from "../services/api";
import { guardarSesion } from "../services/auth";
import "./Login.css";
import { translate } from "../i18n/messages.js";

const MUTATION_LOGIN = `
  mutation($datos: LoginInput!) {
    login(datos: $datos) {
      accessToken
      refreshToken
      usuario {
        id
        nombre
        email
        rol
      }
    }
  }
`;

const MUTATION_CREAR_USUARIO = `
  mutation($datos: UsuarioInput!) {
    crearUsuario(datos: $datos) {
      id
      nombre
      email
      rol
    }
  }
`;

function Login({ onLogin, locale = "es" }) {
  const [modo, setModo] = useState("login");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  function cambiarModo(destino) {
    setModo(destino);
    setError(null);
    setNombre("");
    setEmail("");
    setPassword("");
    setConfirmar("");
  }

  async function iniciarSesion(e) {
    e.preventDefault();
    setEnviando(true);
    setError(null);

    try {
      const data = await fetchGraphQL(MUTATION_LOGIN, {
        datos: { email, password },
      });

      guardarSesion(data.login);

      onLogin();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function registrarse(e) {
    e.preventDefault();
    setError(null);

    if (password !== confirmar) {
      setError(translate(locale, "passwordsMismatch"));
      return;
    }

    setEnviando(true);

    try {
      const data = await fetchGraphQL(MUTATION_CREAR_USUARIO, {
        datos: { nombre, email, password },
      });

      const correo = data.crearUsuario.email;

      const sesion = await fetchGraphQL(MUTATION_LOGIN, {
        datos: { email: correo, password },
      });

      guardarSesion(sesion.login);

      onLogin();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-panel">
        <h2>{modo === "login" ? translate(locale, "signInTitle") : translate(locale, "createAccount")}</h2>

        {modo === "login" ? (
          <form className="login-form" onSubmit={iniciarSesion}>
            <label className="login-field">
              <span>{translate(locale, "email")}</span>
              <input
                type="email"
                placeholder={translate(locale, "emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label className="login-field">
              <span>{translate(locale, "password")}</span>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>

            {error && <p className="login-error">{translate(locale, "signInError")} {error}</p>}

            <button className="login-submit" type="submit" disabled={enviando}>
              {enviando ? translate(locale, "signingIn") : translate(locale, "signIn")}
            </button>
          </form>
        ) : (
          <form className="login-form" onSubmit={registrarse}>
            <label className="login-field">
              <span>{translate(locale, "fullName")}</span>
              <input
                type="text"
                placeholder={locale === "en" ? "Your name" : "Tu nombre"}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
              />
            </label>

            <label className="login-field">
              <span>{translate(locale, "email")}</span>
              <input
                type="email"
                placeholder={translate(locale, "emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label className="login-field">
              <span>{translate(locale, "password")}</span>
              <input
                type="password"
                placeholder={translate(locale, "passwordMin")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
            </label>

            <label className="login-field">
              <span>{translate(locale, "confirmPassword")}</span>
              <input
                type="password"
                placeholder="••••••••"
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
                minLength={8}
                required
              />
            </label>

            {error && <p className="login-error">{translate(locale, "registerError")} {error}</p>}

            <button className="login-submit" type="submit" disabled={enviando}>
              {enviando ? translate(locale, "registering") : translate(locale, "register")}
            </button>
          </form>
        )}

        <p className="login-alternar">
          {modo === "login" ? translate(locale, "noAccount") : translate(locale, "haveAccount")}{" "}
          <button
            type="button"
            className="login-link"
            onClick={() => cambiarModo(modo === "login" ? "registro" : "login")}
          >
            {modo === "login" ? translate(locale, "registerHere") : translate(locale, "signInHere")}
          </button>
        </p>
      </section>
    </div>
  );
}

export default Login;
