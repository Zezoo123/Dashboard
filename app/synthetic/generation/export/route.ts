import { batch, readSettings } from "@/lib/generation";

export const dynamic = "force-dynamic";

/** One table of a trial batch as a CSV file. Takes the same settings in the address as the Generation Studio page. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams, s = readSettings((k) => q.get(k) ?? undefined), table = q.get("table") ?? "", text = batch(s).text(table);
  if (text === null) return new Response("Unknown table", { status: 404 });
  const tag = `seed${s.seed}-history${s.history}-share${Math.round(s.share * 100)}-parts${Math.round(s.parts * 100)}-retention${Math.round(s.retention * 100)}`;
  return new Response(text, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="synthetic-batch-${table}-${tag}.csv"` } });
}
