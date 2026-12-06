# Café del L — E-commerce (Frontend + Backend)

E-Commerce para la Cafetería del L. Construida con Astro + React en el frontend y FastAPI + Strawberry GraphQL en el backend, consumiendo una base de datos PostgreSQL en Supabase.

## Estructura del proyecto

```
La-del-L/
├── front/          # Frontend (Astro + React)
├── p26-back/       # Backend (FastAPI + GraphQL)
└── README.md       # Este archivo
```

---

## Frontend — `front/`

### Requisitos
- Node.js 22.12 o superior
- npm
- Backend ejecutándose en `http://localhost:8000`

### Instalación y ejecución

Desde la carpeta `front/`:

```powershell
npm install
npm run dev
```

El servidor de desarrollo estará disponible en `http://localhost:4321`.

| Comando | Acción |
|---|---|
| `npm run dev` | Iniciar el servidor de desarrollo |
| `npm run build` | Generar la versión de producción en `dist/` |
| `npm run preview` | Previsualizar la compilación de producción |

### Variables de entorno

Crear un archivo `.env` en la raíz de `front/`:

- `PUBLIC_GRAPHQL_URL`: endpoint GraphQL del backend.
- `PUBLIC_API_URL`: URL base de la API REST.
- `PUBLIC_MERCADOPAGO_PUBLIC_KEY`: clave pública de Mercado Pago (modo prueba).

### Rutas principales

| Ruta | Función |
|---|---|
| `/` | Inicio y catálogo |
| `/categorias/[id]` | Productos por categoría |
| `/products/[id]` | Detalle de producto |
| `/carrito` | Carrito de compras |
| `/checkout` | Checkout |
| `/login` | Inicio de sesión |
| `/perfil` | Perfil del usuario |

---

## Backend — `p26-back/`

### Requisitos
- Python 3.10 o superior
- PostgreSQL / Supabase
- Credenciales de Mercado Pago y Brevo

### Instalación

Desde la carpeta `p26-back/`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### Variables de entorno

Crear un archivo `.env` en la raíz de `p26-back/`:

- `DATABASE_URL`: cadena de conexión a PostgreSQL/Supabase.
- `SECRET_KEY`: clave para firmar los JSON Web Tokens.
- `MERCADOPAGO_PUBLIC_KEY`: clave pública de Mercado Pago para el backend.
- `MERCADOPAGO_ACCESS_TOKEN`: Access Token de Mercado Pago usado por el SDK del backend.
- `BREVO-API-KEY`: API key para enviar correos transaccionales con Brevo.
- `BREVO-MCP-API-KEY`: API key de Brevo para el servidor MCP.
- `SUPABASE_URL`: URL base del proyecto Supabase (por ejemplo, `https://<project-ref>.supabase.co`), necesaria para subir imágenes de productos. No incluir `/rest/v1`.
- `SUPABASE_SERVICE_KEY`: clave secreta de servidor de Supabase (service role); no debe ponerse en el frontend.
- `SUPABASE_BUCKET`: nombre del bucket de Storage existente. Si se omite, se usa `imagenes-productos`.

El bucket debe ser público porque la API devuelve URLs públicas para las imágenes. Después de cambiar el `.env`, reiniciar el backend.

### Ejecución

```powershell
python -m uvicorn main:app --reload
```

El backend estará disponible en `http://127.0.0.1:8000`.

| Endpoint | Descripción |
|---|---|
| `POST /graphql` | GraphQL (consultas, mutaciones, suscripciones) |
| `POST /v1/orders` | Crear orden de pago |
| `GET /v1/orders/{pedido_id}/status` | Consultar estado de un pedido |
| `POST /v1/mercadopago/webhook` | Webhook de Mercado Pago |
| `POST /v1/imagenes` | Subir imagen de producto a Supabase Storage |

### Facturación demostrativa

Las facturas generan archivos XML y PDF de demostración, sin timbrado del SAT y sin validez fiscal. La forma de pago se toma del pedido: `04` para tarjeta de crédito y `28` para tarjeta de débito. Las claves de producto/servicio disponibles en el CRUD son `50202300`, `50181900`, `50192700`, `50192100` y `50201700`.

---