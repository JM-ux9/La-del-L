import { fetchGraphQL } from "./api";

const MUTATION_GENERAR_FACTURA = `
  mutation ($pedidoId: Int!, $receptor: ReceptorInput) {
    generarFactura(pedidoId: $pedidoId, receptor: $receptor) {
      pedidoId
      folio
      rfcReceptor
      xmlCfdi
      pdfBase64
    }
  }
`;

function descargarArchivo(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function crearArchivoPdf(base64) {
  const bytes = Uint8Array.from(atob(base64), (caracter) => caracter.charCodeAt(0));
  return new Blob([bytes], { type: "application/pdf" });
}

export async function generarYDescargarFactura(pedidoId, receptor) {
  const variables = { pedidoId };
  if (receptor) variables.receptor = receptor;
  const { generarFactura: factura } = await fetchGraphQL(MUTATION_GENERAR_FACTURA, variables);
  if (!factura?.xmlCfdi || !factura?.pdfBase64) {
    throw new Error("No se recibieron los archivos XML y PDF de la factura.");
  }

  const nombre = `factura-${factura.folio || pedidoId}`;
  descargarArchivo(`${nombre}.xml`, factura.xmlCfdi, "application/xml;charset=utf-8");
  descargarArchivo(`${nombre}.pdf`, crearArchivoPdf(factura.pdfBase64), "application/pdf");
  return factura;
}
