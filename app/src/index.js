import Resolver from '@forge/resolver';
import * as cf from './confluence.js';
import * as store from './store.js';
import { pageState } from './state.js';
import { applyHint } from './engine/apply.js';
import { createSample, removeSample } from './sample.js';

const short = (s, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function describe(h) {
  if (h.kind === 'remove') return `removed "${short(h.text)}"`;
  if (h.kind === 'change') return `changed "${short(h.text)}" to "${short(h.to)}"`;
  if (h.kind === 'add') return `added "${short(h.items?.[0]?.text || h.text)}"`;
  return `rewrote "${short(h.text)}"`;
}

const pageIdFrom = (context, payload) => String(payload?.pageId || context?.extension?.content?.id || '');

// ---------- copy event: remember which page a copy came from ----------
export async function onCopy(event) {
  const pageId = event?.content?.id;
  const originId = event?.originContentId ?? event?.content?.originContentId;
  console.log(JSON.stringify({ event: event?.eventType, pageId, originId, status: event?.content?.status }));
  if (!pageId || !originId) return;
  await store.registerCopy(String(pageId), String(originId));
}

// ---------- UI resolvers (page banner and the app's home page) ----------
const resolver = new Resolver();

resolver.define('getState', async ({ context, payload }) => {
  const pageId = pageIdFrom(context, payload);
  if (!pageId) return { mode: 'none' };
  return pageState('user', pageId);
});

resolver.define('apply', async ({ context, payload }) => {
  const pageId = pageIdFrom(context, payload);
  const st = await pageState('user', pageId, { withHtml: true });
  const hint = st.hints.find((h) => h.id === payload?.hintId);
  if (!hint) return { ok: false, error: 'This suggestion is no longer there. Reload the page.' };
  const storage = applyHint(st._storage, hint);
  const whose = st.mode === 'master' ? 'copies' : 'earlier copies';
  const message = `Before You: ${describe(hint)} (${hint.n} of ${hint.count} ${whose} did this)`;
  await cf.updatePage('user', pageId, { title: st.title, storage, version: st.version + 1, message });
  return { ok: true, message };
});

resolver.define('dismiss', async ({ context, payload }) => {
  await store.dismiss(pageIdFrom(context, payload), String(payload?.hintId));
  return { ok: true };
});

resolver.define('home', async () => {
  const [spaces, samples, masters] = await Promise.all([
    cf.listSpaces('user').catch(() => []),
    store.getSamples(),
    store.getMasters(),
  ]);
  const watched = await Promise.all(
    masters.slice(-10).map(async (m) => {
      const p = await cf.getPage('user', m).catch(() => null);
      if (!p) return null;
      return { id: m, title: p.title, url: cf.webUrl(p), copies: (await store.getFamily(m)).length };
    }),
  );
  return {
    spaces: spaces.map((s) => ({ id: String(s.id), key: s.key, name: s.name, type: s.type })),
    samples,
    watched: watched.filter(Boolean).reverse(),
  };
});

resolver.define('createSample', async ({ payload }) => createSample('user', payload?.spaceId));
resolver.define('removeSample', async () => removeSample('user'));

export const uiResolver = resolver.getDefinitions();

// ---------- Rovo actions (also exposed as MCP tools) ----------
const actionPageId = (payload) =>
  String(
    payload?.pageId ||
      payload?.context?.confluence?.contentId ||
      payload?.context?.confluence?.resourceId ||
      payload?.context?.contentId ||
      '',
  ).trim();

async function stateFor(pageId) {
  try {
    return await pageState('user', pageId);
  } catch (e) {
    console.log(JSON.stringify({ asUserFailed: String(e).slice(0, 200) }));
    return pageState('app', pageId);
  }
}

const kindText = {
  remove: 'Most earlier copies removed this line',
  change: 'Most earlier copies changed this line the same way',
  add: 'Most earlier copies added this',
  fill: 'Everyone rewrote this line in their own words',
};

export async function actionGetHints(payload) {
  const pageId = actionPageId(payload);
  console.log(JSON.stringify({ action: 'get-copy-hints', pageId, ctx: Object.keys(payload?.context || {}) }));
  if (!pageId) return { error: 'No page given. Ask the user to open the Confluence page, or pass its page ID.' };
  const st = await stateFor(pageId);
  if (st.mode === 'none') {
    return { pageId, result: 'This page is not a known copy of another page, and nobody has copied it yet.' };
  }
  return {
    page: st.title,
    pageRole: st.mode === 'master' ? 'original that others copy' : 'copy',
    original: st.rootTitle,
    earlierCopiesCompared: st.copies,
    hints: st.hints.map((h) => ({
      what: kindText[h.kind],
      line: h.text,
      changeTo: h.kind === 'change' ? h.to : undefined,
      howMany: `${h.n} of ${h.count} copies`,
      notesFromPeople: h.reasons.map((r) => `"${r.text}" (${r.title})`),
      examples: h.examples?.map((e) => e.text),
    })),
    howToApply: 'The Before You banner at the top of the page applies or keeps each change. This action does not edit the page.',
  };
}

export async function actionListCopies(payload) {
  const pageId = actionPageId(payload);
  if (!pageId) return { error: 'No page given. Ask the user to open the Confluence page, or pass its page ID.' };
  const st = await stateFor(pageId);
  if (st.mode === 'none') return { pageId, result: 'No known copies.' };
  return { original: st.rootTitle, copiesTheViewerCanOpen: st.copyTitles, count: st.copies };
}
