import os
from typing import Optional
from fpdf import FPDF


def generar_pdf_desde_json(factura: dict, logo_path: Optional[str] = None) -> bytes:
    """
    Construye una representación impresa CFDI 4.0 en memoria usando la paleta
    del logo (Terracota #C87654, Café Oscuro #52433D y Crema #FAF4F0).
    """
    pdf = FPDF(orientation="P", unit="mm", format="Letter")
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)

    # Paleta extraída del logo
    TERRACOTA = (200, 118, 84)   # #C87654 (cuerpo de la taza)
    CAFE_OSCURO = (82, 67, 61)   # #52433D (grano de café / asa)
    CREMA_FONDO = (250, 244, 240)
    GRIS_PLATO = (138, 138, 138) # #8A8A8A (plato de la taza)
    NEGRO_TRAZO = (20, 20, 20)

    emisor = factura["emisor"]
    receptor = factura["receptor"]

    # Barra superior decorativa Terracota
    pdf.set_fill_color(*TERRACOTA)
    pdf.rect(0, 0, 215.9, 4, style="F")

    # --- ENCABEZADO: LOGO, EMISOR Y FOLIO ---
    y_inicio = 12
    x_texto_emisor = 10

    if logo_path and os.path.exists(logo_path):
        pdf.image(logo_path, x=10, y=y_inicio, w=18)
        x_texto_emisor = 31

    pdf.set_xy(x_texto_emisor, y_inicio)
    pdf.set_text_color(*CAFE_OSCURO)
    pdf.set_font("Helvetica", "B", 14)
    pdf.cell(105, 7, emisor["nombre"], new_x="RIGHT", new_y="TOP")

    pdf.set_text_color(*TERRACOTA)
    pdf.set_font("Helvetica", "B", 11)
    pdf.cell(
        0, 7,
        f"FACTURA CFDI 4.0 | {factura['serie']}-{factura['folio']}",
        new_x="LMARGIN", new_y="NEXT", align="R"
    )

    pdf.set_x(x_texto_emisor)
    pdf.set_text_color(*NEGRO_TRAZO)
    pdf.set_font("Helvetica", "", 9)
    pdf.cell(
        105, 5,
        f"RFC Emisor: {emisor['rfc']}  |  Régimen: {emisor['regimenFiscal']}",
        new_x="RIGHT", new_y="TOP"
    )
    pdf.cell(0, 5, f"Fecha: {factura['fecha']}", new_x="LMARGIN", new_y="NEXT", align="R")

    pdf.set_x(x_texto_emisor)
    pdf.set_text_color(*GRIS_PLATO)
    pdf.cell(
        0, 5,
        f"Lugar Expedición (CP): {factura['lugarExpedicion']}  |  Forma Pago: {factura['formaPago']}  |  Método: {factura['metodoPago']}  |  Moneda: {factura['moneda']}",
        new_x="LMARGIN", new_y="NEXT"
    )
    pdf.ln(7)

    # --- BLOQUE RECEPTOR ---
    pdf.set_fill_color(*CREMA_FONDO)
    pdf.set_draw_color(*TERRACOTA)
    pdf.set_text_color(*CAFE_OSCURO)
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(0, 7, "  DATOS DEL RECEPTOR", border="L", new_x="LMARGIN", new_y="NEXT", fill=True)

    pdf.set_text_color(*NEGRO_TRAZO)
    pdf.set_font("Helvetica", "", 9)
    pdf.cell(0, 6, f"  Nombre / Razón Social: {receptor['nombre']}", border="L", new_x="LMARGIN", new_y="NEXT", fill=True)
    pdf.cell(
        0, 6,
        f"  RFC: {receptor['rfc']}   |   CP Fiscal: {receptor['domicilioFiscalCP']}   |   Régimen: {receptor['regimenFiscal']}   |   Uso CFDI: {receptor['usoCFDI']}",
        border="L", new_x="LMARGIN", new_y="NEXT", fill=True
    )
    pdf.ln(6)

    # --- TABLA DE CONCEPTOS ---
    pdf.set_fill_color(*CAFE_OSCURO)
    pdf.set_draw_color(*CAFE_OSCURO)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 9)

    pdf.cell(25, 7, "Clave SAT", border=1, align="C", fill=True)
    pdf.cell(18, 7, "Cant.", border=1, align="C", fill=True)
    pdf.cell(18, 7, "Unidad", border=1, align="C", fill=True)
    pdf.cell(80, 7, "Descripción", border=1, fill=True)
    pdf.cell(25, 7, "P. Unitario", border=1, align="R", fill=True)
    pdf.cell(30, 7, "Importe", border=1, align="R", fill=True, new_x="LMARGIN", new_y="NEXT")

    pdf.set_text_color(*NEGRO_TRAZO)
    pdf.set_font("Helvetica", "", 9)
    pdf.set_draw_color(220, 210, 205)

    for idx, c in enumerate(factura["conceptos"]):
        usar_fondo = idx % 2 == 1
        if usar_fondo:
            pdf.set_fill_color(*CREMA_FONDO)

        pdf.cell(25, 6, str(c["claveProdServ"]), border=1, align="C", fill=usar_fondo)
        pdf.cell(18, 6, str(c["cantidad"]), border=1, align="C", fill=usar_fondo)
        pdf.cell(18, 6, str(c["claveUnidad"]), border=1, align="C", fill=usar_fondo)
        pdf.cell(80, 6, str(c["descripcion"])[:42], border=1, fill=usar_fondo)
        pdf.cell(25, 6, f"${c['valorUnitario']:,.2f}", border=1, align="R", fill=usar_fondo)
        pdf.cell(30, 6, f"${c['importe']:,.2f}", border=1, align="R", fill=usar_fondo, new_x="LMARGIN", new_y="NEXT")

    # --- TOTALES ---
    pdf.ln(5)
    pdf.set_text_color(*CAFE_OSCURO)
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(166, 6, "Subtotal:", align="R")
    pdf.cell(30, 6, f"${factura['subtotal']:,.2f}", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_fill_color(*TERRACOTA)
    pdf.set_text_color(255, 255, 255)
    pdf.cell(136, 7, "")
    pdf.cell(30, 7, "TOTAL MXN:", align="R", fill=True)
    pdf.cell(30, 7, f"${factura['total']:,.2f}", align="R", fill=True, new_x="LMARGIN", new_y="NEXT")

    # --- NOTA AL PIE ---
    pdf.ln(10)
    pdf.set_font("Helvetica", "I", 8)
    pdf.set_text_color(*GRIS_PLATO)
    pdf.cell(0, 5, "Este documento es una representación impresa de un CFDI 4.0 (ObjetoImp 01 - No objeto de impuesto).", align="C")

    return bytes(pdf.output())