/** Conservative HTTP response hardening without altering the app's existing CSP or cookies.
 * A strict Content Security Policy requires separate nonce/style/font testing with Vite
 * and TanStack's streaming SSR, so it is deliberately not guessed here.
 */
export function hardenHttpResponse(
  response: Response,
  requestUrl: string,
  production: boolean,
): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  const contentType = headers.get("content-type")?.toLowerCase() ?? "";
  // User-specific SSR and server-function responses must not be cached by proxies.
  // Do not override explicit controls (e.g. private media's existing no-store header).
  if (
    !headers.has("Cache-Control") &&
    /^(text\/html|application\/json|application\/x-ndjson|text\/x-component)(?:;|$)/.test(
      contentType,
    )
  ) {
    headers.set("Cache-Control", "private, no-store");
  }

  // Never set HSTS for localhost / non-HTTPS traffic; a production edge proxy
  // should set HSTS itself if it rewrites the request scheme internally.
  if (production && new URL(requestUrl).protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000");
  }

  // Preserve status, existing headers (including Set-Cookie), and streaming body.
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
