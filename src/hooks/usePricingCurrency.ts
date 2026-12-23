"use client";

import { useVisitorRegion } from "./useVisitorRegion";

export type PricingCurrency = "ARS" | "USD";

/**
 * Moneda de presentación de la landing.
 *
 * Argentina ve ARS; el resto del mundo ve USD. No se usa para decidir qué
 * proveedor cobra: esa decisión vive en el backend y se confirma con la
 * tarjeta emisora durante el checkout.
 */
export function usePricingCurrency(): PricingCurrency | null {
  const region = useVisitorRegion();
  if (region === null) return null;
  return region === "ar" ? "ARS" : "USD";
}
