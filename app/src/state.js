// Works out, for one page, which family it belongs to and what earlier copies changed.
import * as cf from './confluence.js';
import * as store from './store.js';
import { blocksOf, normalize } from './engine/blocks.js';
import { buildSummary } from './engine/diff.js';
import { computeHints } from './engine/hints.js';

const MAX_SIBLINGS = 15;
const MAX_VERSIONS = 8;
const FRESH_MS = 30 * 60 * 1000;

const limit = async (items, n, fn) => {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const k = next;
      next += 1;
      out[k] = await fn(items[k], k);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
};

// Compare one copy's first saved version with its current one (cached per version).
export async function summarize(who, pageId) {
  let page;
  try {
    page = await cf.getPage(who, pageId);
  } catch (e) {
    if (e.status === 403 || e.status === 404) return null; // viewer cannot open it, so it does not count
    throw e;
  }
  if (!page || page.status !== 'current') return null;
  const version = page.version?.number ?? 1;
  const cached = await store.getCached(pageId, version);
  if (cached) return cached;
  const all = (await cf.getVersions(who, pageId)).sort((a, b) => a.number - b.number);
  let nums = all.map((v) => v.number);
  if (!nums.length || nums[nums.length - 1] !== version) nums.push(version);
  if (nums.length > MAX_VERSIONS) nums = [nums[0], ...nums.slice(-(MAX_VERSIONS - 1))];
  const messages = Object.fromEntries(all.map((v) => [v.number, v.message]));
  const bodies = await limit(nums, 4, async (n) => (await cf.getStorage(who, pageId, n === version ? undefined : n)).storage);
  const summary = buildSummary({
    pageId,
    title: page.title,
    version,
    authorId: page.version?.authorId ?? page.authorId,
    versions: nums.map((n, k) => ({ number: n, message: messages[n] || '', storage: bodies[k] })),
  });
  await store.setCached(pageId, version, summary);
  return summary;
}

// Find a page's original without the copy event (for example if the event is still on its way).
async function detectOriginal(who, page, targetBlocks) {
  const fresh = page.createdAt && Date.now() - Date.parse(page.createdAt) < FRESH_MS;
  const copyTitle = /^copy of /i.test(page.title || '');
  if (!fresh && !copyTitle) return null;
  const mine = new Set(targetBlocks.map((b) => b.norm));
  const masters = (await store.getMasters()).filter((m) => m !== String(page.id)).slice(-10);
  for (const m of masters) {
    try {
      const { page: mp, storage } = await cf.getStorage(who, m);
      if (copyTitle && normalize(page.title.replace(/^copy of /i, '')) === normalize(mp.title)) return m;
      const theirs = new Set(blocksOf(storage).map((b) => b.norm));
      let shared = 0;
      for (const n of mine) if (theirs.has(n)) shared += 1;
      const union = new Set([...mine, ...theirs]).size;
      if (union && shared / union >= 0.6) return m;
    } catch (e) {
      // the viewer may not be able to open that original; skip it
    }
  }
  return null;
}

// Full state for the banner, the agent and the "apply" action.
export async function pageState(who, pageId, { withHtml = false } = {}) {
  pageId = String(pageId);
  let origin = await store.getOrigin(pageId);
  let members = await store.getFamily(pageId);
  let mode = members.length ? 'master' : origin ? 'copy' : 'none';
  if (mode === 'none') {
    const meta = await cf.getPage(who, pageId).catch(() => null);
    if (!meta) return { mode: 'none' };
    const fresh = meta.createdAt && Date.now() - Date.parse(meta.createdAt) < FRESH_MS;
    if (!fresh && !/^copy of /i.test(meta.title || '')) return { mode: 'none' };
    const { storage } = await cf.getStorage(who, pageId);
    const found = await detectOriginal(who, meta, blocksOf(storage));
    if (!found) return { mode: 'none', fresh: true };
    await store.registerCopy(pageId, found);
    origin = await store.getOrigin(pageId);
    mode = 'copy';
  }
  const rootId = mode === 'master' ? pageId : origin.root;
  if (mode === 'copy') {
    members = await store.getFamily(rootId);
    if (!members.includes(pageId)) await store.registerCopy(pageId, origin.parent || rootId);
  }
  const others = members.filter((id) => id !== pageId).slice(-MAX_SIBLINGS);
  const [{ page, storage }, rootPage, dismissed] = await Promise.all([
    cf.getStorage(who, pageId),
    mode === 'copy' ? cf.getPage(who, rootId).catch(() => null) : Promise.resolve(null),
    store.getDismissed(pageId),
  ]);
  const summaries = (await limit(others, 4, (id) => summarize(who, id).catch(() => null))).filter(Boolean);
  const target = blocksOf(storage);
  const hints = summaries.length >= 3 ? computeHints(target, summaries, { dismissed }) : [];
  return {
    mode,
    pageId,
    title: page?.title,
    version: page?.version?.number,
    rootId,
    rootTitle: mode === 'master' ? page?.title : rootPage?.title,
    rootUrl: mode === 'master' ? cf.webUrl(page) : cf.webUrl(rootPage),
    copies: summaries.length,
    copyTitles: summaries.map((s) => s.title),
    hints: withHtml ? hints : hints.map(({ toInner, toOuter, html, norm, afterNorm, ...rest }) => rest),
    _storage: withHtml ? storage : undefined,
  };
}
