/**
 * Enlace de video de un caso de éxito → URL incrustable. Solo se incrustan YouTube y Vimeo (con el
 * dominio sin cookies de YouTube); cualquier otra URL se muestra como enlace, nunca como iframe.
 */
export function videoEmbedUrl(url: string | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.replace(/^www\./, "");
  const id = (value: string | null | undefined, pattern: RegExp) => (value && pattern.test(value) ? value : null);

  if (host === "youtube.com" || host === "m.youtube.com") {
    const videoId = parsed.pathname.startsWith("/embed/")
      ? id(parsed.pathname.split("/")[2], /^[\w-]{6,20}$/)
      : id(parsed.searchParams.get("v"), /^[\w-]{6,20}$/);
    return videoId ? `https://www.youtube-nocookie.com/embed/${videoId}` : null;
  }
  if (host === "youtu.be") {
    const videoId = id(parsed.pathname.slice(1), /^[\w-]{6,20}$/);
    return videoId ? `https://www.youtube-nocookie.com/embed/${videoId}` : null;
  }
  if (host === "vimeo.com") {
    const videoId = id(parsed.pathname.split("/").filter(Boolean).at(-1), /^\d{5,12}$/);
    return videoId ? `https://player.vimeo.com/video/${videoId}` : null;
  }
  return null;
}
