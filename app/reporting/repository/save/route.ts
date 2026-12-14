import { NextResponse } from "next/server";
import { loadDb } from "@/lib/data";
import { readSpec } from "@/lib/report";
import { save } from "@/lib/repository";

/** Saves the report sent by the Report Builder's form, then opens it in the repository. */
export async function POST(request: Request) {
  const form = await request.formData(), fields = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  const db = loadDb(), out = save(db, fields.name ?? "", readSpec(db, fields));
  const to = new URL(`/reporting/repository?report=${encodeURIComponent(out.report.id)}&done=${out.added ? (out.version.n === 1 ? "saved" : "version") : "same"}`, request.url);
  return NextResponse.redirect(to, 303);
}
