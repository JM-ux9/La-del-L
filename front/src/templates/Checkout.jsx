import { useEffect, useRef, useState } from "react";
import { fetchGraphQL } from "../services/api";
import {
  consultarEstadoOrdenMercadoPago,
  crearOrdenMercadoPago,
  obtenerMercadoPago,
} from "../services/payments";
import { useCarrito, calcularTotal } from "../store/carrito";
import { useDivisa } from "../store/divisa";
import "./Checkout.css";
import {
  formatMessage,
  localizedPath,
  translate,
  translateError,
  translateProductName,
} from "../i18n/messages.js";

const MUTATION_CREAR_PEDIDO = `
  mutation($datos: PedidoInput!) {
    crearPedido(datos: $datos) {
      id
      total
      status
    }
  }
`;

function Checkout({ onPedidoCreado, onVolver, locale = "es" }) {
  const { items, vaciarCarrito } = useCarrito();
  const carritoItems = Array.isArray(items)
    ? items.filter(
        (item) =>
          item &&
          item.producto &&
          item.producto.id != null &&
          item.producto.nombre &&
          Number.isFinite(Number(item.producto.precio)) &&
          Number(item.cantidad) > 0
      )
    : [];
  const total = calcularTotal(carritoItems);
  const moneda = useDivisa((estado) => estado.moneda);
  const tasas = useDivisa((estado) => estado.tasas);
  const convertir = useDivisa((estado) => estado.convertir);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mercadoPago, setMercadoPago] = useState(null);
  const [brickListo, setBrickListo] = useState(false);
  const [errorSdk, setErrorSdk] = useState(null);
  const [error, setError] = useState(null);
  const [resultadoPendiente, setResultadoPendiente] = useState(null);
  const pedidoPendiente = useRef(null);
  const claveIdempotencia = useRef(null);
  const brickContainer = useRef(null);
  const enviandoRef = useRef(false);
  const pagoIniciadoRef = useRef(false);

  useEffect(() => {
    if (!modalAbierto) return undefined;

    let activo = true;
    obtenerMercadoPago()
      .then((cliente) => {
        if (activo) {
          setMercadoPago(cliente);
          setErrorSdk(null);
        }
      })
      .catch((err) => {
        if (activo) setErrorSdk(translateError(err.message, locale));
      });

    return () => {
      activo = false;
      setMercadoPago(null);
    };
  }, [modalAbierto]);

  useEffect(() => {
    if (
      !modalAbierto ||
      !mercadoPago ||
      !brickContainer.current ||
      pagoIniciadoRef.current ||
      resultadoPendiente
    ) return undefined;

    let activo = true;
    let brickController;
    setBrickListo(false);
    setError(null);

    async function renderCardPaymentBrick(bricksBuilder) {
      brickController = await bricksBuilder.create(
        "cardPayment",
        "cardPaymentBrick_container",
        {
          initialization: { amount: Number(total) },
          callbacks: {
            onReady: () => {
              if (activo) setBrickListo(true);
            },
            onSubmit: async (formData, additionalData) => {
              if (enviandoRef.current) return;
              enviandoRef.current = true;
              pagoIniciadoRef.current = true;
              setEnviando(true);
              setError(null);

              try {
                if (!activo) {
                  throw new Error(translate(locale, "paymentFormUnavailable"));
                }

                const camposFaltantes = [
                  ["token", formData?.token],
                  ["payment_method_id", formData?.payment_method_id],
                  ["payment_type_id", additionalData?.paymentTypeId],
                  ["installments", formData?.installments],
                  ["payer.email", formData?.payer?.email],
                ]
                  .filter(([, valor]) => valor === undefined || valor === null || valor === "")
                  .map(([campo]) => campo);

                if (camposFaltantes.length > 0) {
                  throw new Error(
                    formatMessage(locale, "paymentMissingFields", {
                      fields: camposFaltantes.join(", "),
                    })
                  );
                }

                let pedido = pedidoPendiente.current;
                if (!pedido) {
                  const renglones = carritoItems.map((item) => ({
                    productoId: item.producto.id,
                    cantidad: item.cantidad,
                  }));
                  const data = await fetchGraphQL(MUTATION_CREAR_PEDIDO, {
                    datos: { renglones },
                  });
                  pedido = data.crearPedido;
                  pedidoPendiente.current = pedido;
                }

                if (Number(pedido.total).toFixed(2) !== Number(total).toFixed(2)) {
                  throw new Error(
                    translate(locale, "cartTotalChanged")
                  );
                }

                if (!claveIdempotencia.current) {
                  claveIdempotencia.current = crypto.randomUUID();
                }

                const paymentMethodId = String(formData.payment_method_id);
                const resultadoOrden = await crearOrdenMercadoPago({
                  pedido_id: pedido.id,
                  token: formData.token,
                  payment_method_id: paymentMethodId,
                  payment_method_type: additionalData.paymentTypeId,
                  installments: Number(formData.installments),
                  payer: {
                    email: formData.payer.email,
                    ...(formData.payer.identification?.type && formData.payer.identification?.number
                      ? {
                          identification: {
                            type: formData.payer.identification.type,
                            number: formData.payer.identification.number,
                          },
                        }
                      : {}),
                  },
                }, claveIdempotencia.current);

                if (resultadoOrden.status !== "processed") {
                  const mensaje =
                    resultadoOrden.status === "canceled"
                      ? translate(locale, "paymentWasCancelled")
                      : formatMessage(locale, "paymentStatus", { status: resultadoOrden.status });
                  window.location.href = `${locale === "en" ? "/en" : ""}/pago-error?error=${encodeURIComponent(mensaje)}&tipo=${resultadoOrden.status}&pedido_id=${pedido.id}`;
                  return;
                }

                vaciarCarrito();
                onPedidoCreado(pedido);
              } catch (err) {
                pagoIniciadoRef.current = false;
                const mensaje = err instanceof Error
                  ? translateError(err.message, locale)
                  : translate(locale, "unknownPaymentError");
                console.error("No se pudo procesar el pago del Checkout:", err);
                window.location.href = `${locale === "en" ? "/en" : ""}/pago-error?error=${encodeURIComponent(mensaje)}&tipo=orden`;
                throw err;
              } finally {
                enviandoRef.current = false;
                setEnviando(false);
              }
            },
            onError: (err) => {
              console.error("Error en el formulario de pago de MercadoPago:", err);
              if (activo) {
                const mensaje =
                  err?.message ||
                  (typeof err === "string"
                    ? translateError(err, locale)
                    : translate(locale, "paymentFormError"));
                window.location.href = `${locale === "en" ? "/en" : ""}/pago-error?error=${encodeURIComponent(mensaje)}&tipo=brick`;
              }
            },
          },
        }
      );

      if (!activo) {
        brickController.unmount();
      }
    }

    renderCardPaymentBrick(mercadoPago.bricks()).catch((err) => {
      if (activo) setErrorSdk(translateError(err.message, locale));
    });

    return () => {
      activo = false;
      if (brickController) brickController.unmount();
      setBrickListo(false);
    };
  }, [
    modalAbierto,
    mercadoPago,
    total,
    items,
    vaciarCarrito,
    onPedidoCreado,
    resultadoPendiente,
  ]);

  useEffect(() => {
    if (!resultadoPendiente?.pedido_id || resultadoPendiente.status === "canceled") {
      return undefined;
    }

    let activo = true;
    let temporizador;

    async function consultarEstado() {
      try {
        const resultado = await consultarEstadoOrdenMercadoPago(
          resultadoPendiente.pedido_id
        );
        if (!activo) return;

        if (resultado.status === "PAGADO") {
          const pedido = pedidoPendiente.current;
          setResultadoPendiente(null);
          vaciarCarrito();
          onPedidoCreado(pedido);
          return;
        }
        if (resultado.status === "RECHAZADO") {
          setResultadoPendiente((actual) => ({
            ...actual,
            status: "canceled",
          }));
          return;
        }
      } catch (err) {
        console.error("No se pudo consultar el estado de la orden:", err);
      }

      if (activo) {
        temporizador = window.setTimeout(consultarEstado, 5000);
      }
    }

    consultarEstado();
    return () => {
      activo = false;
      window.clearTimeout(temporizador);
    };
  }, [
    resultadoPendiente?.pedido_id,
    resultadoPendiente?.status,
    vaciarCarrito,
    onPedidoCreado,
  ]);

  function cerrarModal() {
    if (!enviando) {
      setModalAbierto(false);
      setError(null);
      setErrorSdk(null);
      setBrickListo(false);
    }
  }

  return (
    <div className="checkout-page">
      <button className="checkout-back" onClick={onVolver}>← {translate(locale, "back")}</button>
      <section className="checkout-panel">
        <h2>{translate(locale, "checkoutTitle")}</h2>

        <div className="checkout-items">
          {carritoItems.map((item) => (
            <div className="checkout-item" key={item.producto.id}>
              <span>{translateProductName(item.producto.nombre, locale)}</span>
              <span>x{item.cantidad}</span>
            </div>
          ))}
        </div>

        <div className="checkout-total">
          <span>{translate(locale, "total")}</span>
          <strong>${Number(total).toFixed(2)}</strong>
        </div>

        <button
          className="checkout-submit"
          onClick={() => setModalAbierto(true)}
          disabled={!carritoItems || carritoItems.length === 0}
        >
          {translate(locale, "pay")}
        </button>
      </section>

      {modalAbierto && (
        <div className="checkout-modal-backdrop" onMouseDown={(evento) => {
          if (evento.target === evento.currentTarget) cerrarModal();
        }}>
          <section
            className="checkout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="checkout-modal-title"
          >
            <button
              className="checkout-modal-close"
              type="button"
              onClick={cerrarModal}
              aria-label={translate(locale, "close")}
              disabled={enviando}
            >
              ×
            </button>
            <h2 id="checkout-modal-title">{translate(locale, "paymentDetails")}</h2>
            <p className="checkout-modal-total">{translate(locale, "paymentTotal")} {convertir(total).toFixed(2)} {moneda}</p>

            {errorSdk && (
              <p className="checkout-error" role="alert">
                {errorSdk}
              </p>
            )}
            {error && (
              <p className="checkout-error" role="alert">
                {translate(locale, "paymentErrorPrefix")} {error}
              </p>
            )}

            {resultadoPendiente ? (
              <div className="checkout-payment-pending" role="status">
                {resultadoPendiente.status === "canceled" ? (
                  <>
                    <p>{translate(locale, "paymentCancelled")}</p>
                    <button
                      className="checkout-submit"
                      type="button"
                      onClick={() => {
                        claveIdempotencia.current = null;
                        pagoIniciadoRef.current = false;
                        enviandoRef.current = false;
                        setResultadoPendiente(null);
                      }}
                    >
                      {translate(locale, "retry")}
                    </button>
                  </>
                ) : (
                  <>
                    <p>
                      {resultadoPendiente.status === "action_required"
                        ? translate(locale, "verifyCard")
                        : translate(locale, "confirmingPayment")}
                    </p>
                    {resultadoPendiente.url && (
                      <iframe
                        title={translate(locale, "secureMercadoPagoVerification")}
                        src={resultadoPendiente.url}
                        className="checkout-payment-challenge"
                      />
                    )}
                    <a href={localizedPath("/mis-pedidos", locale)}>{translate(locale, "checkOrders")}</a>
                  </>
                )}
              </div>
            ) : (
              <>
                {!errorSdk && !brickListo && (
                  <p className="checkout-payment-loading">{translate(locale, "paymentLoading")}</p>
                )}
                <div
                  id="cardPaymentBrick_container"
                  ref={brickContainer}
                  className="checkout-card-payment-brick"
                />
              </>
            )}
            <div className="checkout-modal-actions">
              <button
                className="checkout-modal-cancel"
                type="button"
                onClick={cerrarModal}
                disabled={enviando}
              >
                {translate(locale, "cancel")}
              </button>
              {enviando && <span role="status">{translate(locale, "processingPayment")}</span>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default Checkout;