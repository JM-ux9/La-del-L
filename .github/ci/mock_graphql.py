import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PIXEL = bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000"
    "1f15c4890000000d49444154789c6360f8cf00000301010018dd8db00000000049454e44ae426082"
)

CATEGORIAS = [
    {"id": 1, "nombre": "Bebida"},
    {"id": 2, "nombre": "Plato Fuerte"},
    {"id": 3, "nombre": "Postre"},
]

PRODUCTOS = [
    {
        "id": i,
        "nombre": f"Producto {i}",
        "precio": 20 + i * 5,
        "imagen": f"http://127.0.0.1:8000/img/{i}.png",
        "disponible": True,
        "temperatura": None,
        "activo": True,
        "categoria": CATEGORIAS[i % len(CATEGORIAS)],
    }
    for i in range(1, 7)
]


class Handler(BaseHTTPRequestHandler):
    def _cabeceras(self, status, tipo):
        self.send_response(status)
        self.send_header("Content-Type", tipo)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/img/"):
            self._cabeceras(200, "image/png")
            self.wfile.write(PIXEL)
        else:
            self._cabeceras(200, "text/plain")
            self.wfile.write(b"ok")

    def do_POST(self):
        largo = int(self.headers.get("Content-Length", 0))
        query = json.loads(self.rfile.read(largo) or b"{}").get("query", "")
        data = {}
        if "productos" in query:
            data["productos"] = PRODUCTOS
        if "categorias" in query:
            data["categorias"] = CATEGORIAS
        self._cabeceras(200, "application/json")
        self.wfile.write(json.dumps({"data": data}).encode())

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()