import { createContext, useContext, useEffect, useState } from "react";

const StorefrontCurrencyContext = createContext("USD");

function browserCurrency() {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  if (timeZone === "Asia/Kolkata" || timeZone === "Asia/Calcutta") return "INR";
  if (timeZone?.includes("/")) return "USD";
  return navigator.language?.split("-").includes("IN") ? "INR" : "USD";
}

export function StorefrontCurrencyProvider({ children }) {
  const [currency, setCurrency] = useState(browserCurrency);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    const controller = new AbortController();
    fetch("/api/storefront-country", { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (data?.currency === "INR" || data?.currency === "USD") setCurrency(data.currency);
      })
      .catch(() => {}); // Keep the browser fallback if the host has no country endpoint.
    return () => controller.abort();
  }, []);

  return (
    <StorefrontCurrencyContext.Provider value={currency}>
      {children}
    </StorefrontCurrencyContext.Provider>
  );
}

export function useStorefrontCurrency() {
  return useContext(StorefrontCurrencyContext);
}
