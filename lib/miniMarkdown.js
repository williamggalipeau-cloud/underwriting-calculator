// 1.2.0: a small reader for the user manual (docs/USER_MANUAL.md), so the
// manual opens inside the app instead of on GitHub. It understands what the
// manual uses: headings, paragraphs, lists, tables, code blocks, quotes and,
// inside a line, `code`, **bold**, *italic*, [links](…) and <br>. Pure
// functions: parseMarkdown() gives blocks, splitInline() the pieces of a line.

export const slug = (t) => String(t).toLowerCase().replace(/`/g, "").replace(/[^a-z0-9 _-]/g, "").trim().replace(/\s+/g, "-");

const cells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));

export function parseMarkdown(text) {
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;
  const isBreak = (l) => !l.trim() || /^(#{1,6} |```|> |\||\s*([-*+]|\d+\.) |---+\s*$)/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith("```")) {
      const body = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) body.push(lines[i]);
      i++;
      out.push({ type: "code", text: body.join("\n") });
      continue;
    }
    const h = /^(#{1,6}) (.*)$/.exec(l);
    if (h) { out.push({ type: "heading", level: h[1].length, text: h[2].trim(), id: slug(h[2]) }); i++; continue; }
    if (/^---+\s*$/.test(l)) { out.push({ type: "rule" }); i++; continue; }
    if (l.trim().startsWith("|") && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1] ?? "") && (lines[i + 1] ?? "").includes("-")) {
      const head = cells(l), rows = [];
      for (i += 2; i < lines.length && lines[i].trim().startsWith("|"); i++) rows.push(cells(lines[i]));
      out.push({ type: "table", head, rows });
      continue;
    }
    if (l.startsWith("> ") || l === ">") {
      const body = [];
      for (; i < lines.length && (lines[i].startsWith("> ") || lines[i] === ">"); i++) body.push(lines[i].replace(/^> ?/, ""));
      out.push({ type: "quote", text: body.join(" ") });
      continue;
    }
    if (/^\s*([-*+]|\d+\.) /.test(l)) {
      const items = [];
      for (; i < lines.length; i++) {
        const m = /^(\s*)([-*+]|\d+\.) (.*)$/.exec(lines[i]);
        if (m) items.push({ depth: Math.min(3, Math.floor(m[1].length / 2)), ordered: /\d/.test(m[2]), mark: m[2], text: m[3] });
        else if (lines[i].trim() && /^\s+/.test(lines[i]) && items.length) items[items.length - 1].text += " " + lines[i].trim(); // a wrapped line of the item above
        else break;
      }
      out.push({ type: "list", items });
      continue;
    }
    const body = [l];
    for (i++; i < lines.length && !isBreak(lines[i]); i++) body.push(lines[i]);
    out.push({ type: "para", text: body.join(" ") });
  }
  return out;
}

// The manual in parts: what comes before the first "## " heading, then one part per "## " heading.
export function sections(blocks) {
  const out = [{ title: "Start", id: "start", blocks: [] }];
  for (const b of blocks) {
    if (b.type === "heading" && b.level === 2) out.push({ title: b.text, id: b.id, blocks: [b] });
    else out[out.length - 1].blocks.push(b);
  }
  return out.filter((s) => s.blocks.length);
}

// A line in pieces: { t: "text" | "code" | "bold" | "italic" | "link" | "br", text, href }.
export function splitInline(text) {
  const out = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\([^)\s]+\))|(<br\s*\/?>)|(\*[^*\s][^*]*\*)/g;
  let last = 0, m;
  const s = String(text ?? "");
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ t: "text", text: s.slice(last, m.index) });
    if (m[1]) out.push({ t: "code", text: m[1].slice(1, -1) });
    else if (m[2]) out.push({ t: "bold", text: m[2].slice(2, -2) });
    else if (m[3]) { const x = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(m[3]); out.push({ t: "link", text: x[1].replace(/`/g, ""), href: x[2] }); }
    else if (m[4]) out.push({ t: "br" });
    else out.push({ t: "italic", text: m[5].slice(1, -1) });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ t: "text", text: s.slice(last) });
  return out;
}

// The plain words of a part, for the manual's search box.
export const plainText = (blocks) => blocks.map((b) => (b.type === "table" ? [b.head, ...b.rows].flat().join(" ") : b.type === "list" ? b.items.map((x) => x.text).join(" ") : b.text ?? "")).join(" ");
