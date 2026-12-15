import { describe, expect, it, vi } from "vitest";

import { FetchError, fetchOk } from "./http.mjs";

const ok = () => ({ status: 200 });
const status = (code) => ({ status: code });

describe("fetchOk", () => {
  it("devuelve la respuesta 200 sin reintentar", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(ok());
    await fetchOk("https://api.test/x", { fetchImpl, sleep: vi.fn() });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("reintenta con espera creciente ante 5xx y termina bien", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(status(503)).mockResolvedValueOnce(status(502)).mockResolvedValue(ok());
    const sleep = vi.fn().mockResolvedValue(undefined);
    await fetchOk("https://api.test/x", { fetchImpl, sleep, baseDelayMs: 1000 });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([1000, 2000]);
  });

  it("falla tras 3 reintentos con el motivo del último intento", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(status(500));
    const sleep = vi.fn().mockResolvedValue(undefined);
    await expect(fetchOk("https://api.test/x", { fetchImpl, sleep })).rejects.toThrow("respondió 500");
    expect(fetchImpl).toHaveBeenCalledTimes(4);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([1000, 2000, 4000]);
  });

  it("no reintenta un 404: no mejora esperando", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(status(404));
    await expect(fetchOk("https://api.test/x", { fetchImpl, sleep: vi.fn() })).rejects.toBeInstanceOf(FetchError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("reintenta ante errores de red", async () => {
    const fetchImpl = vi.fn().mockRejectedValueOnce(new Error("ECONNREFUSED")).mockResolvedValue(ok());
    await fetchOk("https://api.test/x", { fetchImpl, sleep: vi.fn().mockResolvedValue(undefined) });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("explica el tiempo agotado", async () => {
    const timeout = Object.assign(new Error("t"), { name: "TimeoutError" });
    const fetchImpl = vi.fn().mockRejectedValue(timeout);
    await expect(
      fetchOk("https://api.test/x", { fetchImpl, retries: 0, timeoutMs: 20_000, sleep: vi.fn() }),
    ).rejects.toThrow("no respondió en 20 s");
  });
});
