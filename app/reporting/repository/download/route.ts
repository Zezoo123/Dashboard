import { loadDb } from "@/lib/data";
import { run, toCsv } from "@/lib/report";
import { download, specOf } from "@/lib/repository";

export const dynamic = "force-dynamic";

/** One version of a stored report as a CSV file, worked out from today's data. The download is written to the log. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams, hit = download(q.get("report") ?? "", q.get("v") ? Number(q.get("v")) : undefined);
  if (!hit) return new Response("Unknown report", { status: 404 });
  const db = loadDb(), spec = specOf(db, hit.version), name = hit.report.id.replace(/^(r|starter)-/, "");
  return new Response(toCsv(spec, run(db, spec)), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="sample-${name}-v${hit.version.n}.csv"` } });
}
