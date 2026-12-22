// Compares the first version of a copied page with a later version, line by line.
import { similarity, blocksOf } from './blocks.js';

const CHANGE_MIN = 0.5;

// Longest common subsequence over exact normalized lines.
export function lcsPairs(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i += 1;
    else j += 1;
  }
  return pairs;
}

// Returns { removed, changed, added } with live block references (not serializable).
export function diffBlocks(base, cur) {
  const pairs = lcsPairs(base.map((b) => b.norm), cur.map((b) => b.norm));
  pairs.push([base.length, cur.length]);
  const removed = [];
  const changed = [];
  const added = [];
  let i = 0;
  let j = 0;
  let lastBaseNorm = '';
  for (const [mi, mj] of pairs) {
    const gapA = base.slice(i, mi);
    const gapB = cur.slice(j, mj);
    const usedB = new Map(); // index in gapB -> base block
    const pairedA = new Map(); // base block -> cur block
    for (const a of gapA) {
      let best = -1;
      let bestSim = CHANGE_MIN;
      gapB.forEach((b, k) => {
        if (usedB.has(k) || a.kind !== b.kind) return;
        const s = similarity(a.norm, b.norm);
        if (s >= bestSim) {
          bestSim = s;
          best = k;
        }
      });
      if (best >= 0) {
        usedB.set(best, a);
        pairedA.set(a, gapB[best]);
      }
    }
    let anchor = lastBaseNorm;
    let run = null;
    gapB.forEach((b, k) => {
      if (usedB.has(k)) {
        anchor = usedB.get(k).norm;
        run = null;
        return;
      }
      if (!run) {
        run = { afterNorm: anchor, items: [] };
        added.push(run);
      }
      run.items.push(b);
    });
    for (const a of gapA) {
      const b = pairedA.get(a);
      if (b) changed.push({ norm: a.norm, text: a.text, kind: a.kind, toNorm: b.norm, toText: b.text, toBlock: b });
      else removed.push({ norm: a.norm, text: a.text, kind: a.kind });
    }
    if (mi < base.length) lastBaseNorm = base[mi].norm;
    i = mi + 1;
    j = mj + 1;
  }
  return { removed, changed, added };
}

// HTML for a run of added lines: whole list/table when every item in it is new, else the items.
function runHtml(run, curBlocks) {
  const out = [];
  const seen = new Set();
  for (const it of run.items) {
    if (it.container) {
      const all = curBlocks.filter((b) => b.container === it.container);
      if (all.every((b) => run.items.includes(b))) {
        if (!seen.has(it.container)) {
          seen.add(it.container);
          out.push(it.container.toString());
        }
        continue;
      }
    }
    out.push(it.node.toString());
  }
  return out.join('');
}

// Serializable summary of what one copy changed since its first version.
// versions: [{ number, message, storage }] in ascending order; the first is the copy as made.
export function buildSummary({ pageId, title, version, authorId, versions }) {
  const parsed = versions.map((v) => ({ ...v, blocks: blocksOf(v.storage) }));
  const base = parsed[0];
  const last = parsed[parsed.length - 1];
  const final = diffBlocks(base.blocks, last.blocks);
  const steps = parsed.slice(1).map((p) => ({
    number: p.number,
    message: String(p.message || '').trim(),
    d: p === last ? final : diffBlocks(base.blocks, p.blocks),
  }));
  const reasonFor = (pred) => {
    for (const s of steps) if (pred(s.d)) return s.message ? { text: s.message, v: s.number } : null;
    return null;
  };
  return {
    pageId: String(pageId),
    title,
    version,
    authorId: authorId || null,
    baseNorms: base.blocks.map((b) => b.norm),
    removed: final.removed.map((r) => ({
      norm: r.norm,
      text: r.text,
      kind: r.kind,
      reason: reasonFor((d) => d.removed.some((x) => x.norm === r.norm)),
    })),
    changed: final.changed.map((c) => ({
      norm: c.norm,
      text: c.text,
      kind: c.kind,
      toNorm: c.toNorm,
      toText: c.toText,
      toInner: c.toBlock.node.innerHTML,
      toOuter: c.toBlock.node.toString(),
      reason: reasonFor((d) => d.changed.some((x) => x.norm === c.norm)),
    })),
    added: final.added.map((run) => ({
      afterNorm: run.afterNorm,
      norm: run.items.map((x) => x.norm).join(' '),
      firstNorm: run.items[0].norm,
      items: run.items.map((x) => ({ text: x.text, kind: x.kind })),
      html: runHtml(run, last.blocks),
      reason: reasonFor((d) => d.added.some((a) => a.items.some((x) => x.norm === run.items[0].norm))),
    })),
  };
}
