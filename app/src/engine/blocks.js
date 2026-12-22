// Turns Confluence storage format (XHTML) into a flat list of comparable "lines".
// A line is a paragraph, heading, list item or table row.
import { parse } from 'node-html-parser';

const SIMPLE = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre']);
const PARSE_OPTS = {
  lowerCaseTagName: false,
  comment: true,
  voidTag: { closingSlash: true },
  blockTextElements: { script: true, style: true, pre: true },
};

export function normalize(text) {
  return String(text || '')
    .replace(/&nbsp;|\u00a0/g, ' ')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d"'`]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const words = (norm) => (norm ? norm.split(' ') : []);

// Dice coefficient over words (multiset). 1 = same words, 0 = nothing in common.
export function similarity(a, b) {
  if (a === b) return 1;
  const wa = words(a);
  const wb = words(b);
  if (!wa.length || !wb.length) return 0;
  const left = new Map();
  for (const w of wa) left.set(w, (left.get(w) || 0) + 1);
  let shared = 0;
  for (const w of wb) {
    const c = left.get(w);
    if (c) {
      shared += 1;
      left.set(w, c - 1);
    }
  }
  return (2 * shared) / (wa.length + wb.length);
}

const tagOf = (node) => String(node.rawTagName || '').toLowerCase();
const isEl = (node) => node && node.nodeType === 1;
const textOf = (node) => String(node.text || '').replace(/\s+/g, ' ').trim();

export function parseStorage(storage) {
  return parse(String(storage || ''), PARSE_OPTS);
}

export function extractBlocks(root) {
  const blocks = [];
  const push = (node, kind, container, text) => {
    const t = text ?? textOf(node);
    if (!t) return;
    blocks.push({ i: blocks.length, kind, text: t, norm: normalize(t), node, container });
  };
  for (const node of root.childNodes) {
    if (!isEl(node)) continue;
    const tag = tagOf(node);
    if (tag === 'ul' || tag === 'ol') {
      for (const li of node.childNodes) if (isEl(li) && tagOf(li) === 'li') push(li, 'li', node);
    } else if (tag === 'table') {
      for (const tr of node.querySelectorAll('tr')) {
        const cells = tr.childNodes.filter((c) => isEl(c) && (tagOf(c) === 'td' || tagOf(c) === 'th'));
        push(tr, 'tr', node, cells.map(textOf).filter(Boolean).join(' | '));
      }
    } else if (SIMPLE.has(tag)) {
      push(node, tag, null);
    } else {
      push(node, 'other', null);
    }
  }
  return blocks;
}

export function blocksOf(storage) {
  return extractBlocks(parseStorage(storage));
}
