// Applies one hint to a page's storage format and returns the new storage.
import { parseStorage, extractBlocks } from './blocks.js';

const isItemHtml = (html) => /^\s*<(li|tr)\b/i.test(html);

export function applyHint(storage, hint) {
  const root = parseStorage(storage);
  const blocks = extractBlocks(root);

  if (hint.kind === 'add') {
    const anchor = hint.afterNorm ? blocks.find((b) => b.norm === hint.afterNorm) : null;
    if (hint.afterNorm && !anchor) throw new Error('The place to add this is no longer on the page.');
    if (!anchor) return hint.html + root.toString();
    if (isItemHtml(hint.html) && (anchor.kind === 'li' || anchor.kind === 'tr')) {
      anchor.node.insertAdjacentHTML('afterend', hint.html);
    } else if (anchor.container) {
      anchor.container.insertAdjacentHTML('afterend', hint.html);
    } else {
      anchor.node.insertAdjacentHTML('afterend', hint.html);
    }
    return root.toString();
  }

  const b = blocks.find((x) => x.norm === hint.norm);
  if (!b) throw new Error('That line is no longer on this page.');

  if (hint.kind === 'remove') {
    b.node.remove();
    if (b.container) {
      const left = extractBlocks(root).some((x) => x.container === b.container);
      if (!left) b.container.remove();
    }
    return root.toString();
  }

  if (hint.kind === 'change') {
    if (b.kind === 'tr') b.node.replaceWith(hint.toOuter);
    else b.node.set_content(hint.toInner);
    return root.toString();
  }

  throw new Error('This hint cannot be applied automatically.');
}

export function verbFor(hint, mode) {
  const where = mode === 'master' ? 'the original' : 'this page';
  if (hint.kind === 'remove') return `Removed a line from ${where}`;
  if (hint.kind === 'change') return `Changed a line in ${where}`;
  if (hint.kind === 'add') return `Added a section to ${where}`;
  return 'Updated';
}
