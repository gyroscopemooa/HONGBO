const ID = /^[\w-]{11}$/;

export function parseYoutubeVideo(input: string | null | undefined): { id: string; shorts: boolean } | null {
  const s = (input ?? "").trim();
  if (!s) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\.|^m\./, "");
  let id: string | null = null;
  let shorts = false;
  if (host === "youtu.be") id = url.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [, kind, second] = url.pathname.split("/");
    shorts = kind === "shorts";
    if (kind === "watch") id = url.searchParams.get("v");
    else if (kind === "shorts" || kind === "embed" || kind === "live") id = second ?? null;
  }
  return id && ID.test(id) ? { id, shorts } : null;
}

export function parseYoutubeId(input: string | null | undefined): string | null {
  return parseYoutubeVideo(input)?.id ?? null;
}

export const youtubeWatchUrl = (id: string, shorts = false) =>
  shorts ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`;
