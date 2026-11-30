import Login from "../templates/Login";

function leerUsuario() {
  try {
    return JSON.parse(localStorage.getItem("usuario") || "null");
  } catch (e) {
    return null;
  }
}

function PaginaLogin({ locale = "es" }) {
  function logueado() {
    const usuario = leerUsuario();
    if (usuario && usuario.rol === "ADMIN") {
      window.location.href = "/dashboard";
    } else {
      window.location.href = locale === "en" ? "/en/" : "/";
    }
  }

  return <Login onLogin={logueado} locale={locale} />;
}

export default PaginaLogin;