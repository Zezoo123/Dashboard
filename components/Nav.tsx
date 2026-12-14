"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AREAS, screenForUrl } from "@/lib/screens";

const Chevron = () => <svg className="chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>;

const ICONS = [
  "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 8h6V4h-6z",
  "M5 16h14M6.5 16v2M17.5 16v2M4 16v-3.500l2-5h12l2 5V16M5.500 11h13",
  "M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5",
  "M4 20V9l8-5 8 5v11M9 20v-6h6v6",
  "M4 19h16M7 16V9M12 16V5M17 16v-4",
  "M12 3l8 3v6c0 4.500-3.300 7.800-8 9-4.700-1.200-8-4.500-8-9V6z",
  "M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  "M5 5h14v10H9l-4 4z",
].map((d) => d.replace(/(\d)00\b/g, "$1"));
const AreaIcon = ({ i }: { i: number }) => <svg className="area-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[i % ICONS.length]} /></svg>;

/** Sidebar listing every screen by area. A drawer below 1024px, opened from the top bar. */
export default function Nav() {
  const path = usePathname();
  const current = screenForUrl(path);
  const [open, setOpen] = useState(false);
  const side = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => { setOpen(false); }, [path]);                        // close the drawer after navigating
  useEffect(() => {
    side.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("keydown", onKey);
    side.current?.querySelector<HTMLElement>("a")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <div className="mobile-bar">
        <button ref={button} type="button" className="menu-btn" aria-expanded={open} aria-controls="side" onClick={() => setOpen((o) => !o)}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.6" /></svg>
          Menu
        </button>
        <span className="title">{current ? `${current.code} ${current.title}`.trim() : "Alfardan Intelligence"}</span>
      </div>
      <button type="button" className={open ? "scrim open" : "scrim"} aria-label="Close menu" tabIndex={-1} onClick={() => setOpen(false)} />
      <aside id="side" className={open ? "side open" : "side"} ref={side}>
        <div className="side-brand">
          <span className="brand-mark" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 3v18M4 7.500l8 4.500 8-4.500" /></svg></span>
          <div className="brand-name">Alfardan<span>Intelligence</span></div>
        </div>
        <nav aria-label="Screens">
          {AREAS.map((area, i) => (
            // Keyed on the current area so navigating opens that group; other groups keep whatever the user toggled.
            <details key={`${area.id}-${current?.area.id === area.id}`} open={current?.area.id === area.id || undefined}>
              <summary><AreaIcon i={i} />{area.title}<Chevron /></summary>
              {area.screens.map((screen) => (
                <Link key={screen.path} href={screen.path} aria-current={current?.path === screen.path ? "page" : undefined}>
                  <span className="code">{screen.code || "+"}</span>
                  <span>{screen.title}</span>
                  {screen.model ? <span className="live-dot model" title="Read from the forecasting model run"><span className="sr-only">Read from the forecasting model run</span></span> : screen.real ? <span className="live-dot real" title="Runs on real public data"><span className="sr-only">Runs on real public data</span></span> : screen.live ? <span className="live-dot" title="Runs on sample data"><span className="sr-only">Runs on sample data</span></span> : null}
                </Link>
              ))}
            </details>
          ))}
        </nav>
        <div className="side-foot">
          <span className="sample">No Alfardan data</span>
          <div className="key"><span className="live-dot" />Computed from the sample data</div>
          <div className="key"><span className="live-dot real" />Real public data for Qatar</div>
          <div className="key"><span className="live-dot model" />Read from the forecasting model run</div>
          <div className="key">Others are concept screens</div>
        </div>
      </aside>
    </>
  );
}
