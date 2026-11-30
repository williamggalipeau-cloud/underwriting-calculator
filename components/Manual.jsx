"use client";

// 1.2.0 (the design release, D17): the user manual inside the app. It reads
// the same file as before (docs/USER_MANUAL.md, copied into the site when it
// is built: scripts/copy-manual.cjs) and shows one section at a time, with a
// contents list and a search box, so it can be read on a phone.
import { useEffect, useMemo, useState } from "react";
import { parseMarkdown, sections, splitInline, plainText } from "@/lib/miniMarkdown";
import { BASE_PATH } from "@/lib/assetPhotos";

const REPO_DOCS = "https://github.com/williamggalipeau-cloud/underwriting-calculator/blob/main/docs/";

function Inline({ text, onAnchor }) {
  return splitInline(text).map((x, i) => {
    if (x.t === "code") return <code key={i} className="rounded bg-gray-100 px-1 py-px font-mono text-[12px] text-gray-800">{x.text}</code>;
    if (x.t === "bold") return <strong key={i} className="font-semibold text-gray-900">{x.text}</strong>;
    if (x.t === "italic") return <em key={i}>{x.text}</em>;
    if (x.t === "br") return <br key={i} />;
    if (x.t === "link") {
      if (x.href.startsWith("#")) return <a key={i} href={x.href} onClick={(e) => { e.preventDefault(); onAnchor(x.href.slice(1)); }} className="text-primary underline-offset-2 hover:underline">{x.text}</a>; // a link, so it sits in the line of text (a button is 40px tall on a phone)
      const href = /^https?:/.test(x.href) ? x.href : REPO_DOCS + x.href;
      return <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">{x.text}</a>;
    }
    return <span key={i}>{x.text}</span>;
  });
}

function Block({ b, onAnchor }) {
  if (b.type === "heading") {
    const cls = b.level <= 2 ? "mt-1 text-lg font-semibold text-gray-900" : b.level === 3 ? "mt-5 text-base font-semibold text-gray-900" : "mt-4 text-sm font-semibold text-gray-900";
    const H = `h${Math.min(6, b.level + 1)}`;
    return <H id={`manual-${b.id}`} className={`scroll-mt-28 ${cls}`}><Inline text={b.text} onAnchor={onAnchor} /></H>;
  }
  if (b.type === "para") return <p className="mt-2 text-[13px] leading-5 text-gray-700"><Inline text={b.text} onAnchor={onAnchor} /></p>;
  if (b.type === "quote") return <blockquote className="mt-2 border-l-4 border-gray-200 pl-3 text-[13px] leading-5 text-gray-600"><Inline text={b.text} onAnchor={onAnchor} /></blockquote>;
  if (b.type === "code") return <pre className="mt-2 overflow-x-auto rounded-lg bg-gray-50 p-3 font-mono text-[12px] leading-5 text-gray-800">{b.text}</pre>;
  if (b.type === "rule") return <hr className="my-4 border-gray-200" />;
  if (b.type === "list") return (
    <ul className="mt-2 space-y-1 text-[13px] leading-5 text-gray-700">
      {b.items.map((it, i) => (
        <li key={i} className="flex gap-2" style={{ paddingLeft: `${it.depth * 16}px` }}>
          <span className="shrink-0 text-gray-500">{it.ordered ? it.mark : "•"}</span>
          <span className="min-w-0"><Inline text={it.text} onAnchor={onAnchor} /></span>
        </li>
      ))}
    </ul>
  );
  if (b.type === "table") return (
    <div className="mt-2 overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-left text-[13px] leading-5">
        <thead className="bg-gray-50 text-xs font-medium text-gray-600"><tr>{b.head.map((c, i) => <th key={i} className="px-2.5 py-2 align-bottom"><Inline text={c} onAnchor={onAnchor} /></th>)}</tr></thead>
        <tbody className="divide-y divide-gray-100 text-gray-700">{b.rows.map((r, i) => <tr key={i} className="align-top">{r.map((c, k) => <td key={k} className="px-2.5 py-2"><Inline text={c} onAnchor={onAnchor} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
  return null;
}

export default function Manual() {
  const [text, setText] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState("start");
  const [find, setFind] = useState("");
  useEffect(() => {
    let live = true;
    fetch(`${BASE_PATH}/USER_MANUAL.md`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`the file did not load (${r.status})`)))).then((t) => live && setText(t)).catch((e) => live && setError(e.message || String(e)));
    return () => { live = false; };
  }, []);
  const parts = useMemo(() => (text == null ? [] : sections(parseMarkdown(text)).map((s) => ({ ...s, words: plainText(s.blocks).toLowerCase() }))), [text]);
  const q = find.trim().toLowerCase();
  const hits = q.length >= 2 ? parts.filter((s) => s.words.includes(q)) : parts;
  const cur = parts.find((s) => s.id === open) ?? parts[0];
  // A link to a heading: open the part that holds it, then scroll to it once it is on the screen.
  const onAnchor = (id) => {
    const s = parts.find((x) => x.blocks.some((b) => b.type === "heading" && b.id === id));
    if (!s) return;
    setOpen(s.id);
    setTimeout(() => document.getElementById(`manual-${id}`)?.scrollIntoView({ block: "start" }), 60);
  };

  return (
    <div className="text-gray-900" data-testid="manual">
      <h2 className="text-[22px] leading-7 font-semibold">User manual</h2>
      <p className="text-sm text-gray-600">How every screen and calculation works. Pick a section, or search the whole manual.</p>
      {error ? <p className="mt-3 rounded-lg bg-neg-soft px-3 py-2 text-sm text-neg" role="alert">The manual could not be opened: {error}. <a className="underline" href={`${REPO_DOCS}USER_MANUAL.md`} target="_blank" rel="noopener noreferrer">Open it on GitHub</a>.</p> : null}
      {text == null && !error ? <p className="mt-3 text-sm text-gray-500">Opening the manual…</p> : null}
      {parts.length > 0 && (
        <div className="mt-4 gap-6 lg:flex">
          <nav aria-label="Manual sections" className="shrink-0 lg:w-64" data-testid="manual-contents">
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search the manual" aria-label="Search the manual" className="h-9 w-full rounded-md border border-gray-300 px-2.5 text-sm" />
            {q.length >= 2 && <p className="mt-1 text-xs text-gray-500" data-testid="manual-hits">{hits.length ? `Found in ${hits.length} section${hits.length === 1 ? "" : "s"}` : "Not found in the manual"}</p>}
            <ul className="mt-2 flex gap-1 overflow-x-auto pb-1 lg:block lg:space-y-0.5 lg:overflow-visible">
              {hits.map((s) => (
                <li key={s.id} className="shrink-0">
                  <button type="button" onClick={() => { setOpen(s.id); window.scrollTo({ top: 0 }); }} aria-current={cur?.id === s.id ? "true" : undefined} className={`w-full whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-[13px] lg:whitespace-normal ${cur?.id === s.id ? "bg-primary-soft font-medium text-primary" : "text-gray-700 hover:bg-gray-100"}`}>{s.title}</button>
                </li>
              ))}
            </ul>
          </nav>
          <article className="min-w-0 flex-1 max-lg:mt-3" data-testid="manual-section">
            {cur?.blocks.map((b, i) => <Block key={`${cur.id}-${i}`} b={b} onAnchor={onAnchor} />)}
          </article>
        </div>
      )}
    </div>
  );
}
