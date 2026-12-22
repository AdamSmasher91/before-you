// Thin Confluence REST helpers. "who" is 'user' (the person viewing) or 'app'.
import api, { route } from '@forge/api';

const client = (who) => (who === 'app' ? api.asApp() : api.asUser());

async function call(who, r, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await client(who).requestConfluence(r, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`Confluence ${res.status}: ${text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return text ? JSON.parse(text) : null;
}

export const getPage = (who, id) => call(who, route`/wiki/api/v2/pages/${id}`);

export async function getStorage(who, id, version) {
  if (!version) {
    const p = await call(who, route`/wiki/api/v2/pages/${id}?body-format=storage`);
    return { page: p, storage: p?.body?.storage?.value ?? '' };
  }
  try {
    const p = await call(who, route`/wiki/api/v2/pages/${id}?body-format=storage&version=${version}`);
    return { page: p, storage: p?.body?.storage?.value ?? '' };
  } catch (e) {
    if (e.status !== 400 && e.status !== 404) throw e;
    const c = await call(who, route`/wiki/rest/api/content/${id}?status=historical&version=${version}&expand=body.storage`);
    return { page: c, storage: c?.body?.storage?.value ?? '' };
  }
}

// The latest 50 versions are plenty for this app.
export async function getVersions(who, id) {
  const r = await call(who, route`/wiki/api/v2/pages/${id}/versions?limit=50`);
  return (r?.results ?? []).map((v) => ({ number: v.number, message: v.message || '', authorId: v.authorId, createdAt: v.createdAt }));
}

export async function updatePage(who, id, { title, storage, version, message }) {
  return call(who, route`/wiki/api/v2/pages/${id}`, {
    method: 'PUT',
    body: {
      id: String(id),
      status: 'current',
      title,
      body: { representation: 'storage', value: storage },
      version: { number: version, message },
    },
  });
}

export async function createPage(who, { spaceId, parentId, title, storage }) {
  return call(who, route`/wiki/api/v2/pages`, {
    method: 'POST',
    body: {
      spaceId: String(spaceId),
      status: 'current',
      title,
      ...(parentId ? { parentId: String(parentId) } : {}),
      body: { representation: 'storage', value: storage },
    },
  });
}

export const deletePage = (who, id) => call(who, route`/wiki/api/v2/pages/${id}`, { method: 'DELETE' });

export async function listSpaces(who) {
  const r = await call(who, route`/wiki/api/v2/spaces?limit=100&status=current`);
  return r?.results ?? [];
}

export const getSpace = (who, id) => call(who, route`/wiki/api/v2/spaces/${id}`);

export async function addFooterComment(who, pageId, storage) {
  return call(who, route`/wiki/api/v2/footer-comments`, {
    method: 'POST',
    body: { pageId: String(pageId), body: { representation: 'storage', value: storage } },
  });
}

export const webUrl = (page) => (page?._links?.webui ? `/wiki${page._links.webui}` : null);
