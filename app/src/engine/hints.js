// Aggregates what earlier copies changed into a short list of hints for one page.
import { similarity } from './blocks.js';

export const DEFAULTS = { minCopies: 3, minShare: 0.5, max: 5 };

export function hintId(kind, norm) {
  let h = 5381;
  const s = `${kind}|${norm}`;
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return `${kind}-${h.toString(36)}`;
}

const reasonsFrom = (pairs) => {
  const out = [];
  const seen = new Set();
  for (const [s, entry] of pairs) {
    const text = entry?.reason?.text;
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push({ text, title: s.title });
    if (out.length >= 3) break;
  }
  return out;
};

// target: blocks of the page being viewed. siblings: summaries from buildSummary().
export function computeHints(target, siblings, opts = {}) {
  const { minCopies, minShare, max } = { ...DEFAULTS, ...opts };
  const dismissed = new Set(opts.dismissed || []);
  const hints = [];
  const targetNorms = new Set(target.map((b) => b.norm));
  const seenLine = new Set();

  for (const b of target) {
    if (seenLine.has(b.norm)) continue;
    seenLine.add(b.norm);
    const started = siblings.filter((s) => s.baseNorms.includes(b.norm));
    const count = started.length;
    if (count < minCopies) continue;
    const rem = started.map((s) => [s, s.removed.find((r) => r.norm === b.norm)]).filter(([, r]) => r);
    const chg = started.map((s) => [s, s.changed.find((c) => c.norm === b.norm)]).filter(([, c]) => c);
    if (rem.length / count >= minShare) {
      hints.push({
        id: hintId('remove', b.norm),
        kind: 'remove',
        norm: b.norm,
        text: b.text,
        n: rem.length,
        count,
        reasons: reasonsFrom(rem),
        copies: rem.map(([s]) => s.title),
      });
      continue;
    }
    if (chg.length / count < minShare) continue;
    const groups = new Map();
    for (const pair of chg) {
      const k = pair[1].toNorm;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(pair);
    }
    const top = [...groups.values()].sort((x, y) => y.length - x.length)[0];
    if (top.length / count >= minShare) {
      const first = top[0][1];
      hints.push({
        id: hintId('change', b.norm),
        kind: 'change',
        norm: b.norm,
        text: b.text,
        to: first.toText,
        toInner: first.toInner,
        toOuter: first.toOuter,
        blockKind: first.kind,
        n: top.length,
        count,
        reasons: reasonsFrom(top),
        copies: top.map(([s]) => s.title),
      });
    } else {
      hints.push({
        id: hintId('fill', b.norm),
        kind: 'fill',
        norm: b.norm,
        text: b.text,
        n: chg.length,
        count,
        examples: chg.slice(0, 3).map(([s, c]) => ({ title: s.title, text: c.toText })),
        reasons: [],
        copies: chg.map(([s]) => s.title),
      });
    }
  }

  // Additions: the same new lines added after the same place by most copies.
  const clusters = [];
  for (const s of siblings) {
    for (const a of s.added) {
      if (a.afterNorm && !targetNorms.has(a.afterNorm)) continue;
      let cl = clusters.find((c) => c.afterNorm === a.afterNorm && similarity(c.firstNorm, a.firstNorm) >= 0.6);
      if (!cl) {
        cl = { afterNorm: a.afterNorm, firstNorm: a.firstNorm, members: [] };
        clusters.push(cl);
      }
      if (!cl.members.some((m) => m.s === s)) cl.members.push({ s, a });
    }
  }
  for (const cl of clusters) {
    const base = siblings.filter((s) => !cl.afterNorm || s.baseNorms.includes(cl.afterNorm)).length;
    if (base < minCopies || cl.members.length < 2 || cl.members.length / base < minShare) continue;
    if (target.some((b) => similarity(b.norm, cl.firstNorm) >= 0.6)) continue; // already there
    const tally = new Map();
    for (const m of cl.members) tally.set(m.a.norm, (tally.get(m.a.norm) || 0) + 1);
    const rep = [...cl.members].sort(
      (x, y) => tally.get(y.a.norm) - tally.get(x.a.norm) || y.a.norm.length - x.a.norm.length,
    )[0].a;
    hints.push({
      id: hintId('add', `${cl.afterNorm}>${cl.firstNorm}`),
      kind: 'add',
      afterNorm: cl.afterNorm,
      text: rep.items.map((x) => x.text).join(' '),
      items: rep.items,
      html: rep.html,
      n: cl.members.length,
      count: base,
      reasons: reasonsFrom(cl.members.map((m) => [m.s, m.a])),
      copies: cl.members.map((m) => m.s.title),
    });
  }

  // Things you can apply first; "everyone rewrote this" reminders last.
  const order = { remove: 0, change: 1, add: 2, fill: 3 };
  return hints
    .filter((h) => !dismissed.has(h.id))
    .sort(
      (x, y) =>
        (x.kind === 'fill') - (y.kind === 'fill') ||
        y.n / y.count - x.n / x.count ||
        y.n - x.n ||
        order[x.kind] - order[y.kind],
    )
    .slice(0, max);
}

// What the UI and agents may see (no HTML).
export function publicHint(h) {
  const { toInner, toOuter, html, norm, afterNorm, ...rest } = h;
  return rest;
}
