import { useEffect, useRef } from "react";

let sdkPromise;

function loadPayPal(clientId) {
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const params = new URLSearchParams({ "client-id": clientId, currency: "USD", intent: "capture" });
    script.src = `https://www.paypal.com/sdk/js?${params}`;
    script.onload = () => resolve(window.paypal);
    script.onerror = () => {
      script.remove();
      sdkPromise = undefined;
      reject(new Error("Couldn't load PayPal. Check your connection and try again."));
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

export default function PayPalCheckoutButton({ clientId, createOrder, onApprove, onCancel, onError }) {
  const container = useRef(null);
  const latest = useRef({ createOrder, onApprove, onCancel, onError });

  useEffect(() => {
    latest.current = { createOrder, onApprove, onCancel, onError };
  }, [createOrder, onApprove, onCancel, onError]);

  useEffect(() => {
    let cancelled = false;
    let buttons;
    loadPayPal(clientId)
      .then((paypal) => {
        if (cancelled) return undefined;
        buttons = paypal.Buttons({
          fundingSource: paypal.FUNDING.PAYPAL,
          createOrder: () => latest.current.createOrder(),
          onApprove: ({ orderID }) => latest.current.onApprove(orderID),
          onCancel: () => latest.current.onCancel(),
          onError: (error) => latest.current.onError(error),
        });
        if (!buttons.isEligible()) throw new Error("PayPal is unavailable for this session.");
        return buttons.render(container.current);
      })
      .catch((error) => { if (!cancelled) latest.current.onError(error); });
    return () => {
      cancelled = true;
      buttons?.close();
    };
  }, [clientId]);

  return <div ref={container} aria-label="Pay with PayPal" />;
}
