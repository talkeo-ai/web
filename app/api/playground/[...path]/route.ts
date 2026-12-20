/**
 * The playground's way to its room, for development only.
 *
 * The room asks for a key on every request, because every call costs money.
 * The key stays on this server: the page calls here, and this adds it on the
 * way to the room. Outside development the route answers 404, so a deployed
 * web has no way in.
 */

const bot = process.env.PLAYGROUND_BOT_URL;
const key = process.env.PLAYGROUND_KEY;

async function pass(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  if (process.env.NODE_ENV !== "development" || !bot || !key) {
    return new Response(null, { status: 404 });
  }
  const { path } = await params;
  const upstream = await fetch(`${bot}/${path.join("/")}`, {
    method: request.method,
    headers: {
      "content-type": request.headers.get("content-type") ?? "application/json",
      "x-playground-key": key,
    },
    body: request.method === "GET" ? undefined : await request.text(),
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") ?? "application/json",
    },
  });
}

export { pass as GET, pass as POST, pass as PATCH };
