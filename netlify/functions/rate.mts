import type { Config } from "@netlify/functions";

// Reference exchange rate for a currency pair on a date, from Frankfurter (central bank rates, no key needed).
// Only the two currency codes and the date are sent. For a day without a published rate the source
// answers with the closest earlier one, so the date it returns can differ from the date asked for.
export default async (req: Request) => {
  const params = new URL(req.url).searchParams;
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const date = params.get("date") ?? "";
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return Response.json({ error: "Invalid currency or date." }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v2/rates?${new URLSearchParams({ base: from, quotes: to, date })}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) throw new Error(`Rate source answered ${res.status}`);
    const row = (await res.json())?.[0];
    if (!(Number(row?.rate) > 0)) return Response.json({ error: "No rate for that date." }, { status: 404 });

    // Today's rate can still be revised; an earlier day's is settled.
    const settled = date < new Date().toISOString().slice(0, 10);
    return Response.json(
      { rate: Number(row.rate), date: String(row.date) },
      {
        headers: {
          "Cache-Control": "no-cache",
          "Netlify-CDN-Cache-Control": `public, max-age=${settled ? 86400 : 3600}`,
          "Netlify-Vary": "query=from|to|date",
        },
      },
    );
  } catch (error) {
    console.error("Exchange rate lookup failed:", error);
    return Response.json({ error: "Exchange rate unavailable." }, { status: 502 });
  }
};

export const config: Config = {
  path: "/api/rate",
  method: "GET",
};
