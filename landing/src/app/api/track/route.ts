/**
 * Cookie-free fallback when no Meta Pixel ID is set.
 * Logs one JSON line per event (visible in Vercel → Logs). No IP, no cookie, no user ID stored.
 */
const EVENTS = new Set(["PageView", "ViewContent", "Contact"]);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { event?: string; params?: Record<string, unknown>; path?: string };
    if (!body.event || !EVENTS.has(body.event)) return new Response(null, { status: 204 });
    const section = typeof body.params?.content_name === "string" ? body.params.content_name.slice(0, 40) : undefined;
    console.log(JSON.stringify({ type: "landing_event", event: body.event, section, path: body.path?.slice(0, 100), at: new Date().toISOString() }));
  } catch {
    /* ignore malformed beacons */
  }
  return new Response(null, { status: 204 });
}
