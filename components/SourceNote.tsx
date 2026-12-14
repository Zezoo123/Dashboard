import { loadReal } from "@/lib/real";

/** Where the real figures on a screen come from, with the publisher's own date. */
export default function SourceNote({ files, note }: { files: string[]; note?: string }) {
  const real = loadReal(), list = real.sources.filter((s) => files.includes(s.file.replace(/\.csv$/, "")));
  return (
    <div className="source-note">
      <b>Source.</b> Qatar Open Data portal, downloaded {real.fetched}. {note}
      <ul>{list.map((s) => <li key={s.file}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>, {s.publisher}, last updated by the publisher {s.modified}, licence {s.licence}.</li>)}</ul>
    </div>
  );
}
