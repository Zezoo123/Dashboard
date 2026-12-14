import { NextResponse } from "next/server";
import { remove } from "@/lib/repository";

/** Deletes one saved report (never a starter), then returns to the repository. */
export async function POST(request: Request) {
  const id = String((await request.formData()).get("report") ?? ""), ok = remove(id);
  return NextResponse.redirect(new URL(`/reporting/repository?done=${ok ? "deleted" : "kept"}`, request.url), 303);
}
