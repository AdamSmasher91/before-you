// Creates and removes the clearly marked sample pages (for judges and first-time users).
import * as cf from './confluence.js';
import * as store from './store.js';
import { MASTER_TITLE, MASTER_BODY, PARENT_TITLE, PARENT_BODY, COPIES, copyTitle, applyStep } from './sample-data.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Confluence answers 409 when two writes touch the same parent at once; wait and try again.
async function retry409(fn, tries = 3) {
  for (let i = 1; ; i += 1) {
    try {
      return await fn();
    } catch (e) {
      if (e.status !== 409 || i >= tries) throw e;
      await sleep(800 * i);
    }
  }
}

async function createUnique(who, args, tag) {
  try {
    return await retry409(() => cf.createPage(who, { ...args, title: tag ? `${args.title} ${tag}` : args.title }));
  } catch (e) {
    if (e.status === 400 && !tag && /title/i.test(e.message)) return null;
    throw e;
  }
}

export async function createSample(who, spaceId) {
  const existing = (await store.getSamples()).find((s) => s.spaceId === String(spaceId));
  if (existing) return { ...existing, already: true };
  const space = await cf.getSpace(who, spaceId);
  let tag = '';
  let parent = await createUnique(who, { spaceId, parentId: space.homepageId, title: PARENT_TITLE, storage: PARENT_BODY }, tag);
  if (!parent) {
    tag = `(${Date.now().toString(36).slice(-4)})`;
    parent = await createUnique(who, { spaceId, parentId: space.homepageId, title: PARENT_TITLE, storage: PARENT_BODY }, tag);
  }
  const master = await createUnique(who, { spaceId, parentId: parent.id, title: MASTER_TITLE, storage: MASTER_BODY }, tag);
  // Create the pages one at a time (parallel creates under one parent conflict), then edit them in parallel.
  const created = [];
  for (const c of COPIES) {
    created.push({ c, p: await createUnique(who, { spaceId, parentId: parent.id, title: copyTitle(c.customer), storage: MASTER_BODY }, tag) });
  }
  const copies = await Promise.all(
    created.map(async ({ c, p }, i) => {
      await sleep(150 * i);
      let storage = MASTER_BODY;
      let version = p.version?.number ?? 1;
      for (const step of c.steps) {
        storage = applyStep(storage, step);
        version += 1;
        await retry409(() => cf.updatePage(who, p.id, { title: p.title, storage, version, message: step.msg }));
      }
      return p;
    }),
  );
  for (const p of copies) await store.registerCopy(p.id, master.id);
  const record = {
    spaceId: String(spaceId),
    spaceName: space.name,
    parentId: String(parent.id),
    masterId: String(master.id),
    masterTitle: master.title,
    masterUrl: cf.webUrl(master),
    copyIds: copies.map((p) => String(p.id)),
    at: Date.now(),
  };
  const samples = await store.getSamples();
  samples.push(record);
  await store.setSamples(samples);
  return record;
}

export async function removeSample(who) {
  const samples = await store.getSamples();
  const ids = [];
  for (const s of samples) {
    const family = await store.getFamily(s.masterId);
    for (const id of [...new Set([...s.copyIds, ...family])]) {
      if (!s.copyIds.includes(id)) continue; // keep pages people made themselves
      await cf.deletePage(who, id).catch(() => null);
      ids.push(id);
    }
    await cf.deletePage(who, s.masterId).catch(() => null);
    await cf.deletePage(who, s.parentId).catch(() => null);
    ids.push(s.masterId, s.parentId);
  }
  await store.forgetPages(ids);
  await store.setSamples([]);
  return { removed: ids.length };
}
