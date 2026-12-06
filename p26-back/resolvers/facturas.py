import base64
import json
from datetime import datetime, timezone
from typing import Optional, List
import strawberry
from strawberry.types import Info
from auth import requerir_usuario, requerir_admin

from pdf_factura import generar_pdf_desde_json

# Ruta opcional a tu logo si lo guardas en el backend (ej. "assets/pwa-192x192.png")
LOGO_FACTURA_PATH = "assets/pwa-192x192.png"

MAPEO_FORMA_PAGO_SAT = {
    "credit_card": "04",
    "debit_card": "28",
    "prepaid_card": "28",
    "bank_transfer": "03",
    "ticket": "01",
    "01": "01",
    "03": "03",
    "04": "04",
    "28": "28",
}


@strawberry.input
class ReceptorInput:
    rfc: str
    nombre: str
    domicilio_fiscal_cp: str
    regimen_fiscal: str  # "605", "612", "626", "616"
    uso_cfdi: str        # "S01" o "G03"


@strawberry.type
class FacturaOutput:
    id: str
    pedido_id: int
    serie: str
    folio: str
    fecha: str
    forma_pago: str
    rfc_receptor: str
    nombre_receptor: str
    total: float
    xml_cfdi: str
    pdf_base64: Optional[str] = None


@strawberry.type
class FacturaResumen:
    pedido_id: int
    rfc_receptor: str


def _construir_xml_cfdi40(factura: dict) -> str:
    """Genera el string XML CFDI 4.0 sin nodos de impuestos (objetoImp='01')."""
    conceptos_xml = "".join(
        f'<cfdi:Concepto ClaveProdServ="{c["claveProdServ"]}" '
        f'Cantidad="{c["cantidad"]}" ClaveUnidad="{c["claveUnidad"]}" '
        f'Descripcion="{c["descripcion"]}" ValorUnitario="{c["valorUnitario"]:.2f}" '
        f'Importe="{c["importe"]:.2f}" ObjetoImp="01"/>'
        for c in factura["conceptos"]
    )

    emisor = factura["emisor"]
    receptor = factura["receptor"]

    return f"""<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Serie="{factura["serie"]}" Folio="{factura["folio"]}" Fecha="{factura["fecha"]}" FormaPago="{factura["formaPago"]}" SubTotal="{factura["subtotal"]:.2f}" Moneda="{factura["moneda"]}" Total="{factura["total"]:.2f}" TipoDeComprobante="{factura["tipoDeComprobante"]}" Exportacion="{factura["exportacion"]}" MetodoPago="{factura["metodoPago"]}" LugarExpedicion="{factura["lugarExpedicion"]}">
  <cfdi:Emisor Rfc="{emisor["rfc"]}" Nombre="{emisor["nombre"]}" RegimenFiscal="{emisor["regimenFiscal"]}"/>
  <cfdi:Receptor Rfc="{receptor["rfc"]}" Nombre="{receptor["nombre"]}" DomicilioFiscalReceptor="{receptor["domicilioFiscalCP"]}" RegimenFiscalReceptor="{receptor["regimenFiscal"]}" UsoCFDI="{receptor["usoCFDI"]}"/>
  <cfdi:Conceptos>{conceptos_xml}</cfdi:Conceptos>
</cfdi:Comprobante>"""


def _generar_pdf_base64(factura_dict: dict) -> str:
    pdf_bytes = generar_pdf_desde_json(factura_dict, logo_path=LOGO_FACTURA_PATH)
    return base64.b64encode(pdf_bytes).decode("utf-8")


async def _procesar_factura_individual(
    conn,
    pedido_id: int,
    usuario_id: int,
    receptor: Optional[ReceptorInput] = None,
    permitir_admin: bool = False,
) -> FacturaOutput:
    # Consultar primero el pedido para asociar la factura a su dueño.
    rows = await conn.fetch(
        """
        SELECT
            ped.id AS pedido_id,
            ped.total,
            ped.status,
            ped.tipo_pago,
            ped.usuario_id,
            dp.cantidad,
            dp.importe,
            prod.id AS producto_id,
            prod.nombre AS producto_nombre,
            prod.clave_producto_sat
        FROM pedido ped
        INNER JOIN detalle_pedido dp ON dp.pedido_id = ped.id
        INNER JOIN producto prod ON prod.id = dp.producto_id
        WHERE ped.id = $1;
        """,
        pedido_id,
    )

    if not rows or (rows[0]["usuario_id"] != usuario_id and not permitir_admin):
        raise Exception("Pedido no encontrado.")
    if rows[0]["status"] in ("CANCELADO", "RECHAZADO", "PENDIENTE"):
        raise Exception("Solo se pueden facturar pedidos pagados.")

    usuario_id = rows[0]["usuario_id"]
    factura_existente = await conn.fetchrow(
        "SELECT * FROM facturas WHERE pedido_id = $1 AND usuario_id = $2",
        pedido_id,
        usuario_id,
    )
    if not factura_existente:
        factura_existente = await conn.fetchrow(
            "SELECT * FROM facturas WHERE pedido_id = $1 ORDER BY fecha DESC LIMIT 1",
            pedido_id,
        )
        if factura_existente and factura_existente["usuario_id"] != usuario_id:
            await conn.execute(
                "UPDATE facturas SET usuario_id = $1 WHERE id = $2",
                usuario_id,
                factura_existente["id"],
            )
    if factura_existente:
        datos_json = (
            factura_existente["factura_json"]
            if isinstance(factura_existente["factura_json"], dict)
            else json.loads(factura_existente["factura_json"])
        )
        return FacturaOutput(
            id=str(factura_existente["id"]),
            pedido_id=factura_existente["pedido_id"],
            serie=factura_existente["serie"],
            folio=factura_existente["folio"],
            fecha=factura_existente["fecha"].isoformat(),
            forma_pago=factura_existente["forma_pago"],
            rfc_receptor=factura_existente["rfc_receptor"],
            nombre_receptor=factura_existente["nombre_receptor"],
            total=float(factura_existente["total"]),
            xml_cfdi=str(factura_existente["xml_cfdi"]),
            pdf_base64=_generar_pdf_base64(datos_json),
        )

    # 3. Normalizar formaPago desde ped.tipo_pago
    tipo_pago_raw = (rows[0]["tipo_pago"] or "").strip()
    forma_pago_sat = MAPEO_FORMA_PAGO_SAT.get(tipo_pago_raw, "99")

    # 4. Definir Receptor
    cp_emisor = "45050"
    if receptor is None:
        datos_receptor = {
            "rfc": "XAXX010101000",

            "nombre": "PUBLICO GENERAL",
            "domicilioFiscalCP": cp_emisor,
            "regimenFiscal": "616",
            "usoCFDI": "S01",
        }
    else:
        if len(receptor.rfc.strip()) != 13:
            raise Exception("El RFC de Persona Física debe tener exactamente 13 caracteres.")
        datos_receptor = {
            "rfc": receptor.rfc.upper().strip(),
            "nombre": receptor.nombre.upper().strip(),
            "domicilioFiscalCP": receptor.domicilio_fiscal_cp.strip(),
            "regimenFiscal": receptor.regimen_fiscal.strip(),
            "usoCFDI": receptor.uso_cfdi.strip(),
        }

    # 5. Armar conceptos sin impuestos
    conceptos = []
    for r in rows:
        cantidad = float(r["cantidad"])
        importe = float(r["importe"])
        conceptos.append({
            "productoId": r["producto_id"],
            "claveProdServ": r["clave_producto_sat"] or "50192700",
            "cantidad": cantidad,
            "claveUnidad": "H87",
            "descripcion": r["producto_nombre"],
            "valorUnitario": round(importe / cantidad, 2),
            "importe": importe,
            "objetoImp": "01",
        })

    ahora_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
    folio = str(pedido_id).zfill(6)
    total = float(rows[0]["total"])

    factura_dict = {
        "version": "4.0",
        "serie": "A",
        "folio": folio,
        "fecha": ahora_iso,
        "tipoDeComprobante": "I",
        "moneda": "MXN",
        "lugarExpedicion": cp_emisor,
        "exportacion": "01",
        "formaPago": forma_pago_sat,
        "metodoPago": "PUE",
        "emisor": {
            "rfc": "CDL261202A91",
            "nombre": "CAFETERIA DEL L SA DE CV",
            "regimenFiscal": "601",
            "domicilioFiscalCP": cp_emisor,
        },
        "receptor": datos_receptor,
        "conceptos": conceptos,
        "subtotal": total,
        "total": total,
    }

    xml_str = _construir_xml_cfdi40(factura_dict)

    # 6. Guardar en la tabla `facturas`
    insertada = await conn.fetchrow(
        """
        INSERT INTO facturas (
            pedido_id, usuario_id, serie, folio, forma_pago,
            rfc_receptor, nombre_receptor, total, factura_json, xml_cfdi
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::xml)
        RETURNING id, fecha;
        """,
        pedido_id,
        usuario_id,
        "A",
        folio,
        forma_pago_sat,
        datos_receptor["rfc"],
        datos_receptor["nombre"],
        total,
        json.dumps(factura_dict),
        xml_str,
    )

    return FacturaOutput(
        id=str(insertada["id"]),
        pedido_id=pedido_id,
        serie="A",
        folio=folio,
        fecha=insertada["fecha"].isoformat(),
        forma_pago=forma_pago_sat,
        rfc_receptor=datos_receptor["rfc"],
        nombre_receptor=datos_receptor["nombre"],
        total=total,
        xml_cfdi=xml_str,
        pdf_base64=_generar_pdf_base64(factura_dict),
    )


@strawberry.type
class FacturaQueries:
    @strawberry.field
    async def mis_facturas(self, info: Info) -> List[FacturaResumen]:
        usuario = requerir_usuario(info)
        pool = info.context["pool"]
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                "SELECT pedido_id, rfc_receptor FROM facturas WHERE usuario_id = $1",
                usuario["usuario_id"],
            )
        return [FacturaResumen(**dict(row)) for row in rows]

    @strawberry.field
    async def get_facturas(self, info: Info) -> List[FacturaOutput]:
        requerir_admin(info)
        pool = info.context["pool"]
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                "SELECT id, pedido_id, serie, folio, fecha, forma_pago, rfc_receptor, nombre_receptor, total, xml_cfdi::text FROM facturas"
            )
        return [FacturaOutput(**dict(r)) for r in rows]

    @strawberry.field
    async def get_factura_xml(self, info: Info, pedido_id: int) -> Optional[str]:
        requerir_usuario(info)
        pool = info.context["pool"]
        async with pool.acquire() as conn:
            row = await conn.fetchval(
                "SELECT xml_cfdi::text FROM facturas WHERE pedido_id = $1", pedido_id
            )
        return row

    @strawberry.field
    async def pdf_factura(self, info: Info, pedido_id: int) -> Optional[str]:
        requerir_usuario(info)
        """Devuelve el PDF en Base64 para un pedido ya facturado."""
        pool = info.context["request"].app.state.pool
        usuario_actual = info.context.get("usuario")
        if not usuario_actual:
            raise Exception("No autenticado.")

        async with pool.acquire() as conn:
            factura_json_raw = await conn.fetchval(
                """
                SELECT factura_json
                FROM facturas
                WHERE pedido_id = $1 AND usuario_id = $2
                """,
                pedido_id,
                usuario_actual["usuario_id"],
            )
            if not factura_json_raw:
                return None

            datos_json = (
                factura_json_raw
                if isinstance(factura_json_raw, dict)
                else json.loads(factura_json_raw)
            )
            return _generar_pdf_base64(datos_json)


@strawberry.type
class FacturaMutation:

    @strawberry.mutation
    async def generar_factura(
        self,
        info: Info,
        pedido_id: int,
        receptor: Optional[ReceptorInput] = None
    ) -> FacturaOutput:
        requerir_usuario(info)
        pool = info.context["request"].app.state.pool
        usuario_actual = info.context.get("usuario")
        if not usuario_actual:
            raise Exception("No autenticado. Envía un token válido en Headers.")

        async with pool.acquire() as conn:
            return await _procesar_factura_individual(
                conn=conn,
                pedido_id=pedido_id,
                usuario_id=usuario_actual["usuario_id"],
                receptor=receptor,
                permitir_admin=usuario_actual.get("rol") == "ADMIN",
            )

    @strawberry.mutation
    async def generar_facturas_ultimo_mes(
        self,
        info: Info,
        receptor: Optional[ReceptorInput] = None,
        solo_usuario_actual: bool = True
    ) -> List[FacturaOutput]:
        requerir_admin(info)
        pool = info.context["request"].app.state.pool
        usuario_actual = info.context.get("usuario")

        if solo_usuario_actual and not usuario_actual:
            raise Exception("No autenticado. Envía un token válido en Headers.")

        async with pool.acquire() as conn:
            if solo_usuario_actual:
                pedidos_pendientes = await conn.fetch(
                    """
                    SELECT ped.id, ped.usuario_id
                    FROM pedido ped
                    LEFT JOIN facturas f ON f.pedido_id = ped.id
                    WHERE ped.status = 'PAGADO'
                      AND ped.usuario_id = $1
                      AND ped.fecha >= NOW() - INTERVAL '1 month'
                      AND f.id IS NULL
                    ORDER BY ped.fecha ASC;
                    """,
                    usuario_actual["usuario_id"],
                )
            else:
                pedidos_pendientes = await conn.fetch(
                    """
                    SELECT ped.id, ped.usuario_id
                    FROM pedido ped
                    LEFT JOIN facturas f ON f.pedido_id = ped.id
                    WHERE ped.status = 'PAGADO'
                      AND ped.fecha >= NOW() - INTERVAL '1 month'
                      AND f.id IS NULL
                    ORDER BY ped.fecha ASC;
                    """
                )

            facturas_generadas: List[FacturaOutput] = []
            for row in pedidos_pendientes:
                factura = await _procesar_factura_individual(
                    conn=conn,
                    pedido_id=row["id"],
                    usuario_id=row["usuario_id"],
                    receptor=receptor,
                )
                facturas_generadas.append(factura)

            return facturas_generadas