export function allowedRequestOrigin(request: Request, config = { siteUrl: process.env.NEXT_PUBLIC_SITE_URL, production: process.env.NODE_ENV === "production" }) {
  const supplied = request.headers.get("origin");
  if (!supplied || supplied === "null") return false;
  try {
    const canonical = config.siteUrl ? new URL(config.siteUrl) : null;
    if (canonical && (!["https:", "http:"].includes(canonical.protocol) || canonical.username || canonical.password)) return false;
    if (config.production) return !!canonical && supplied === canonical.origin;
    return supplied === canonical?.origin || supplied === new URL(request.url).origin;
  } catch { return false; }
}
export function secureRequestCookie(request: Request) {
  try { return new URL(process.env.NEXT_PUBLIC_SITE_URL || request.url).protocol === "https:"; }
  catch { return process.env.NODE_ENV === "production"; }
}
