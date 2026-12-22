// What the app remembers, in Forge key-value storage.
// origin:<pageId>  -> { root, parent, at }   which page a copy came from
// family:<rootId>  -> { members: [pageId] }  every known copy of an original
// masters          -> [rootId]               originals that have copies
// diff:<pageId>:<version> -> summary          cached comparison of one copy
// dismiss:<pageId> -> [hintId]                hints someone chose to keep as is
// samples          -> [{ spaceId, parentId, masterId, copyIds }]
import { kvs } from '@forge/kvs';

export const getOrigin = (pageId) => kvs.get(`origin:${pageId}`);

export async function getFamily(rootId) {
  return (await kvs.get(`family:${rootId}`))?.members ?? [];
}

export async function getMasters() {
  return (await kvs.get('masters')) ?? [];
}

export async function registerCopy(pageId, originId) {
  pageId = String(pageId);
  originId = String(originId);
  if (pageId === originId) return originId;
  const o = await kvs.get(`origin:${originId}`);
  const root = o?.root ?? originId;
  await kvs.set(`origin:${pageId}`, { root, parent: originId, at: Date.now() });
  const fam = (await kvs.get(`family:${root}`)) ?? { members: [] };
  if (!fam.members.includes(pageId)) fam.members.push(pageId);
  fam.updatedAt = Date.now();
  await kvs.set(`family:${root}`, fam);
  const masters = await getMasters();
  if (!masters.includes(root)) {
    masters.push(root);
    await kvs.set('masters', masters.slice(-50));
  }
  return root;
}

export async function forgetPages(ids) {
  const gone = new Set(ids.map(String));
  const masters = await getMasters();
  for (const id of gone) {
    await kvs.delete(`origin:${id}`);
    await kvs.delete(`family:${id}`);
    await kvs.delete(`dismiss:${id}`);
  }
  await kvs.set('masters', masters.filter((m) => !gone.has(m)));
}

export const getCached = (pageId, version) => kvs.get(`diff:${pageId}:${version}`);
export const setCached = (pageId, version, summary) => kvs.set(`diff:${pageId}:${version}`, summary);

export async function getDismissed(pageId) {
  return (await kvs.get(`dismiss:${pageId}`)) ?? [];
}

export async function dismiss(pageId, hintId) {
  const list = await getDismissed(pageId);
  if (!list.includes(hintId)) list.push(hintId);
  await kvs.set(`dismiss:${pageId}`, list.slice(-100));
}

export async function getSamples() {
  return (await kvs.get('samples')) ?? [];
}

export const setSamples = (list) => kvs.set('samples', list);
