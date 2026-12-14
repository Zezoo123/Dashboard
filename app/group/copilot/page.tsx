import Link from "next/link";
import { loadDb } from "@/lib/data";
import ScreenHeader from "@/components/ScreenHeader";
import { ask, TOPICS } from "@/lib/ask";
import type { Search } from "@/lib/params";

export default function Ask({ searchParams }: { searchParams: Search }) {
  const q = (Array.isArray(searchParams.q) ? searchParams.q[0] : searchParams.q)?.trim() ?? "";
  const answer = q ? ask(loadDb(), q) : null;

  return (
    <div className="ask">
      <ScreenHeader path="/group/copilot" sub="Ask a question in plain words. This version gives scripted answers for Automotive, built from the same metric functions as the other screens. It is not connected to an AI model yet." />
      <label htmlFor="q">Your question</label>
      <form method="get" action="/group/copilot" role="search">
        <input id="q" name="q" type="search" autoComplete="off" enterKeyHint="search" defaultValue={q} placeholder="Ask about retention, pricing, technicians, parts or brands" />
        <button type="submit">Ask</button>
      </form>
      {answer ? (
        <div className="card answer" role="status">
          {answer.text}
          {answer.figures ? <small>Based on: {answer.figures}</small> : null}
        </div>
      ) : null}
      <div className="suggest">
        <h2>Try one of these</h2>
        <div className="chips">
        {TOPICS.map((t) => <Link key={t.question} className="chip" href={`/group/copilot?q=${encodeURIComponent(t.question)}`}>{t.question}</Link>)}
        </div>
      </div>
    </div>
  );
}
