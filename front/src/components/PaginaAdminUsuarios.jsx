import { useState, useEffect, useRef } from "react";
import { fetchGraphQL } from "../services/api";
import {
    formatMessage,
    localizedPath,
    translate,
    translateError,
    translateRole,
} from "../i18n/messages.js";

const QUERY_DATOS = `
  query {
    listarUsuarios {
      id
      nombre
      email
      rol
    }
  }
`;

const MUTATION_CREAR = `
  mutation ($datos: UsuarioInput!) {
    crearUsuario(datos: $datos) {
      id
    }
  }
`;

const MUTATION_ASCENDER = `
  mutation ($id: Int!) {
    ascendUser(id: $id)
  }
`;

const MUTATION_DESCENDER = `
  mutation ($id: Int!) {
    descendUser(id: $id)
  }
`;

const MUTATION_ACTUALIZAR = `
  mutation ($id: Int!, $nombre: String!) {
    actualizarNombreUsuario(id: $id, nombre: $nombre)
  }
`;

const MUTATION_ELIMINAR = `
  mutation ($id: Int!) {
    eliminarUsuario(id: $id)
  }
`;

const FORM_VACIO = {
    nombre: "",
    email: "",
    password: "",
    rol: "",
};


function leerUsuario() {
    try {
        return JSON.parse(localStorage.getItem("usuario") || "null");
    } catch (e) {
        return null;
    }
}

function PaginaAdminUsuarios({ locale = "es" }) {
    const [usuarios, setUsuarios] = useState([]);
    const [form, setForm] = useState(FORM_VACIO);
    const [editandoId, setEditandoId] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState(null);
    const formularioRef = useRef(null);

    async function cargarDatos() {
        setCargando(true);
        setError(null);
        try {
            const data = await fetchGraphQL(QUERY_DATOS);
            setUsuarios(data.listarUsuarios);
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

    function editar(usuario) {
        setEditandoId(usuario.id);
        setForm({
            nombre: usuario.nombre,
            email: usuario.email,
            password: "",
            rol: usuario.rol,
        });
        window.requestAnimationFrame(desplazarAlFormulario);
    }

    function cancelar() {
        setEditandoId(null);
        setForm(FORM_VACIO);
    }

    async function guardar() {
        if (form.nombre.trim() === "") {
            setError(translate(locale, "userNameRequired"));
            return;
        } else if (editandoId === null && (form.email.trim() === "" || form.rol === "")) {
            setError(translate(locale, "userNameEmailRoleRequired"));
            return;
        } else if (editandoId === null && form.password.length < 8) {
            setError(translate(locale, "passwordMustBe8Chars"));
            return;
        }

        setGuardando(true);
        setError(null);
        try {
            if (editandoId === null) {
                const datos = {
                    nombre: form.nombre.trim(),
                    email: form.email.trim(),
                    password: form.password,
                };
                const data = await fetchGraphQL(MUTATION_CREAR, { datos });
                if (form.rol === "ADMIN") {
                    await fetchGraphQL(MUTATION_ASCENDER, { id: data.crearUsuario.id });
                }
            } else {
                await fetchGraphQL(MUTATION_ACTUALIZAR, { id: editandoId, nombre: form.nombre.trim() });
            }
            cancelar();
            await cargarDatos();
        } catch (err) {
            setError(translateError(err.message, locale));
        } finally {
            setGuardando(false);
        }
    }

    async function eliminar(usuario) {
        if (!window.confirm(formatMessage(locale, "deleteUserConfirm", { name: usuario.nombre }))) {
            return;
        }
        setError(null);
        try {
            await fetchGraphQL(MUTATION_ELIMINAR, { id: usuario.id });
            await cargarDatos();
        } catch (err) {
            setError(translateError(err.message, locale));
        }
    }

    async function cambiarRol(usuario) {
        const nuevoRol = usuario.rol === "ADMIN" ? "CLIENTE" : "ADMIN";
        if (!window.confirm(formatMessage(locale, "changeUserRoleConfirm", {
            name: usuario.nombre,
            role: translateRole(nuevoRol, locale),
        }))) {
            return;
        }
        setError(null);
        try {
            if (usuario.rol === "ADMIN") {
                await fetchGraphQL(MUTATION_DESCENDER, { id: usuario.id });
            } else if (usuario.rol === "CLIENTE") {
                await fetchGraphQL(MUTATION_ASCENDER, { id: usuario.id });
            }
            await cargarDatos();
        } catch (err) {
            setError(translateError(err.message, locale));
        }
    }

    let contenido;
    if (cargando) {
        contenido = <p>{translate(locale, "loadingUsers")}</p>;
    } else if (usuarios.length === 0) {
        contenido = <p>{translate(locale, "noUsers")}</p>;
    } else {
        contenido = (
            <div className="admin-tabla-contenedor">
                <table className="admin-tabla">
                    <thead>
                        <tr>
                            <th scope="col">{translate(locale, "name")}</th>
                            <th scope="col">{translate(locale, "email")}</th>
                            <th scope="col">{translate(locale, "role")}</th>
                            <th scope="col">{translate(locale, "actions")}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {usuarios.map((usuario) => (
                            <tr key={usuario.id}>
                            <td data-label={translate(locale, "name")}>{usuario.nombre}</td>
                            <td data-label={translate(locale, "email")}>{usuario.email}</td>
                            <td data-label={translate(locale, "role")}>{translateRole(usuario.rol, locale)}</td>
                            <td data-label={translate(locale, "actions")}>
                                    <div className="admin-acciones">
                                        <button onClick={() => editar(usuario)}>{translate(locale, "edit")}</button>
                                        <button onClick={() => cambiarRol(usuario)}>
                                            {translate(locale, usuario.rol === "ADMIN" ? "makeCustomer" : "makeAdmin")}
                                        </button>
                                        <button className="admin-peligro" onClick={() => eliminar(usuario)}>
                                            {translate(locale, "delete")}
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
            <h2>
                {editandoId === null
                    ? translate(locale, "newUser")
                    : `${translate(locale, "editingUser")} #${editandoId}`}
            </h2>

            <div ref={formularioRef} className="admin-form admin-form-estilizado">
                <label>
                    {translate(locale, "name")}
                    <input value={form.nombre} onChange={(e) => cambiarCampo("nombre", e.target.value)} />
                </label>
                {editandoId === null && (
                    <>
                        <label>
                            {translate(locale, "email")}
                            <input
                                type="email"
                                value={form.email}
                                onChange={(e) => cambiarCampo("email", e.target.value)}
                            />
                        </label>
                        <label>
                            {translate(locale, "password")}
                            <input
                                type="password"
                                value={form.password}
                                onChange={(e) => cambiarCampo("password", e.target.value)}
                            />
                        </label>
                        <label>
                            {translate(locale, "role")}
                            <select value={form.rol} onChange={(e) => cambiarCampo("rol", e.target.value)}>
                                <option value="">{translate(locale, "selectOne")}</option>
                                <option value="CLIENTE">{translateRole("CLIENTE", locale)}</option>
                                <option value="ADMIN">{translateRole("ADMIN", locale)}</option>
                            </select>
                        </label>
                    </>
                )}
                <div className="admin-acciones">
                    <button
                        className={editandoId === null ? "admin-crear" : undefined}
                        onClick={guardar}
                        disabled={guardando}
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

            {error && <p className="admin-error">{translate(locale, "errorPrefix")} {error}</p>}

            <h2>{translate(locale, "adminUsers")}</h2>
            {contenido}
        </section>
    );
}

export default PaginaAdminUsuarios;