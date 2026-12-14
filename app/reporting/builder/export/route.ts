import { loadDb } from "@/lib/data";
import { readSpec, run, title, toCsv } from "@/lib/report";

export const dynamic = "force-dynamic";

/** The report on screen as a CSV file. It takes the same address parameters as the Report Builder page. */
export function GET(request: Request) {
  const db = loadDb(), spec = readSpec(db, Object.fromEntries(new URL(request.url).searchParams));
  const name = title(spec).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return new Response(toCsv(spec, run(db, spec)), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="sample-${name}.csv"` } });
}
