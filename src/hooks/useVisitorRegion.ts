"use client";

import { useEffect, useState } from "react";

/** Argentina o el resto del mundo: decide la moneda y la versión de los textos legales. */
export type VisitorRegion = "ar" | "intl";

async function detectCountry(): Promise<string> {
  const paths = new Set([
    new URL("/cdn-cgi/trace", window.location.origin).href,
    "https://axtroos.com/cdn-cgi/trace",
  ]);
  for (const url of paths) {
    try {
      const response = await fetch(url, {
        credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(3500),
      });
      if (!response.ok) continue;
      const country = (await response.text()).match(/^loc=([A-Z]{2})$/m)?.[1];
      if (country) return country;
    } catch {
      // En previews locales consultamos el dominio público si no hay traza propia.
    }
  }
  return "XX";
}

/** Región según la IP del visitante; `null` mientras se consulta. Sin dato, el resto del mundo. */
export function useVisitorRegion(): VisitorRegion | null {
  const [region, setRegion] = useState<VisitorRegion | null>(null);

  useEffect(() => {
    let mounted = true;

    detectCountry().then((country) => {
      if (mounted) setRegion(country === "AR" ? "ar" : "intl");
    });

    return () => {
      mounted = false;
    };
  }, []);

  return region;
}
