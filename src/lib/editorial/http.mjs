/**
 * Pedidos HTTP del build: tiempo máximo y reintentos con espera creciente (spec 0001 § 8.1).
 * Recibe `fetch` y `sleep` para poder probarlo sin red ni esperas reales.
 */

export class FetchError extends Error {}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 429 y 5xx se reintentan; el resto de los 4xx no mejora esperando. */
const isRetryable = (status) => status === 429 || status >= 500;

/**
 * Pide `url` y devuelve la respuesta con estado 200.
 * Reintenta hasta `retries` veces (espera 1 s, 2 s, 4 s…) ante errores de red, tiempo agotado,
 * 429 y 5xx. Lanza `FetchError` con el motivo del último intento.
 */
export async function fetchOk(
  url,
  { fetchImpl = fetch, timeoutMs = 20_000, retries = 3, baseDelayMs = 1_000, sleep = defaultSleep } = {},
) {
  let reason = "sin respuesta";
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) await sleep(baseDelayMs * 2 ** (attempt - 1));
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (response.status === 200) return response;
      reason = `respondió ${response.status}`;
      if (!isRetryable(response.status)) break;
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      reason = timedOut
        ? `no respondió en ${timeoutMs / 1000} s`
        : `error de red (${error instanceof Error ? error.message : String(error)})`;
    }
  }
  throw new FetchError(`${url}: ${reason}.`);
}
