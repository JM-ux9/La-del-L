import unittest
from decimal import Decimal
from pathlib import Path

from fastapi import HTTPException

import main
from schema import schema
from resolvers.producto import Producto
from routers import pagos

RAIZ = Path(__file__).resolve().parent.parent


class EsquemaTests(unittest.TestCase):
    def test_la_app_carga(self):
        rutas = main.app.openapi()["paths"]
        self.assertIn("/v1/orders", rutas)
        self.assertIn("/v1/mercadopago/webhook", rutas)

    def test_schema_graphql_esta_al_dia(self):
        # Si falla: alguien cambió un resolver y no regeneró schema.graphql
        guardado = (RAIZ / "schema.graphql").read_text(encoding="utf-8").replace("\r\n", "\n").strip()
        self.assertEqual(guardado, schema.as_str().strip())

    def test_existen_las_operaciones_que_usa_el_front(self):
        texto = schema.as_str()
        for operacion in [
            "productos(",
            "categorias:",
            "misPedidos:",
            "crearPedido(",
            "setInProgress(",
            "setReady(",
            "crearUsuario(",
            "login(",
        ]:
            with self.subTest(operacion=operacion):
                self.assertIn(operacion, texto)


class ProductoTests(unittest.TestCase):
    def test_acepta_todas_las_columnas_de_la_tabla(self):
        # Mismo dict que regresa SELECT * FROM producto.
        # Si agregan una columna a la tabla, agréguenla aquí y a la clase Producto.
        fila = {
            "id": 1,
            "nombre": "Agua de Horchata",
            "precio": 25.0,
            "imagen": "https://ejemplo.com/horchata.webp",
            "categoria_id": 2,
            "disponible": True,
            "temperatura": "FRIO",
            "activo": True,
            "clave_producto_sat": "50202301",
        }
        producto = Producto(**fila)
        self.assertEqual(producto.nombre, "Agua de Horchata")
        self.assertTrue(producto.activo)


class PagosTests(unittest.TestCase):
    def test_a_decimal_redondea_a_centavos(self):
        self.assertEqual(pagos._a_decimal("35.5"), Decimal("35.50"))
        self.assertEqual(pagos._a_decimal(12), Decimal("12.00"))

    def test_a_decimal_rechaza_importes_invalidos(self):
        with self.assertRaises(HTTPException) as error:
            pagos._a_decimal("no es numero")
        self.assertEqual(error.exception.status_code, 400)

    def test_interpretar_respuesta_correcta(self):
        http, orden, codigo = pagos._interpretar(
            {"status": 201, "response": {"id": "order-1", "status": "processed"}}
        )
        self.assertEqual(http, 201)
        self.assertEqual(orden["id"], "order-1")
        self.assertIsNone(codigo)

    def test_interpretar_respuesta_con_error(self):
        http, orden, codigo = pagos._interpretar(
            {"status": 400, "response": {"errors": [{"code": "invalid_card_token"}]}}
        )
        self.assertEqual(http, 400)
        self.assertEqual(codigo, "invalid_card_token")

    def test_detalle_rechazo_toma_el_pago_rechazado(self):
        orden = {
            "transactions": {
                "payments": [
                    {"status": "processed", "status_detail": "accredited"},
                    {"status": "failed", "status_detail": "insufficient_amount"},
                ]
            }
        }
        self.assertEqual(pagos._detalle_rechazo(orden), "insufficient_amount")

    def test_detalle_rechazo_sin_pagos(self):
        self.assertIsNone(pagos._detalle_rechazo({}))

    def test_hay_mensaje_para_fondos_insuficientes(self):
        self.assertIn("insufficient_amount", pagos.MENSAJES_RECHAZO)


if __name__ == "__main__":
    unittest.main()