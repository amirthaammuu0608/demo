import { getStore } from "@netlify/blobs";

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  let store;
  try {
    store = getStore({ name: "tracker", consistency: "strong" });
  } catch (e) {
    return Response.json({ ok: false, error: "Store init failed: " + e.message }, { status: 500 });
  }

  // POST - save entry
  if (req.method === "POST") {
    try {
      const body = await req.json();
      const { date, data } = body;
      if (!date || !data) return Response.json({ ok: false, error: "Missing date or data" }, { status: 400 });
      await store.setJSON(`day:${date}`, data);
      return Response.json({ ok: true, date });
    } catch (e) {
      return Response.json({ ok: false, error: e.message }, { status: 500 });
    }
  }

  // GET - fetch entries
  if (req.method === "GET") {
    try {
      const url = new URL(req.url);
      const type = url.searchParams.get("type");

      if (type === "day") {
        const date = url.searchParams.get("date");
        const data = await store.get(`day:${date}`, { type: "json" });
        return Response.json({ data: data || null });
      }

      if (type === "all") {
        const { blobs } = await store.list({ prefix: "day:" });
        const entries = await Promise.all(blobs.map(async b => ({
          date: b.key.replace("day:", ""),
          data: await store.get(b.key, { type: "json" })
        })));
        return Response.json({
          entries: entries.filter(e => e.data).sort((a, b) => a.date.localeCompare(b.date))
        });
      }

      if (type === "range") {
        const from = url.searchParams.get("from");
        const to = url.searchParams.get("to");
        const { blobs } = await store.list({ prefix: "day:" });
        const filtered = blobs.filter(b => {
          const d = b.key.replace("day:", "");
          return d >= from && d <= to;
        });
        const entries = await Promise.all(filtered.map(async b => ({
          date: b.key.replace("day:", ""),
          data: await store.get(b.key, { type: "json" })
        })));
        return Response.json({
          entries: entries.filter(e => e.data).sort((a, b) => a.date.localeCompare(b.date))
        });
      }

      return Response.json({ error: "Invalid type" }, { status: 400 });
    } catch (e) {
      return Response.json({ error: e.message }, { status: 500 });
    }
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config = { path: "/api/tracker" };
