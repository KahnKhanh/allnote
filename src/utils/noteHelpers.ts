/**
 * Extracts clean plain text from HTML content so card previews
 * and search queries work naturally without showing raw markup.
 */
export function stripHtml(html: string): string {
  if (!html) return '';
  const withSpaces = html
    .replace(/<\/(p|div|li|br)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ');

  if (typeof document !== 'undefined') {
    const temp = document.createElement('div');
    temp.innerHTML = withSpaces;
    return (temp.textContent || temp.innerText || '').replace(/\s+/g, ' ').trim();
  }

  return withSpaces.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * Keeps only safe, basic formatting tags used by Memo's editor.
 */
export function sanitizeNoteHtml(html: string): string {
  if (!html || typeof document === 'undefined') return html;

  const allowedTags = new Set(['B', 'STRONG', 'I', 'EM', 'UL', 'LI', 'P', 'BR', 'DIV']);
  const container = document.createElement('div');
  container.innerHTML = html;

  const cleanNode = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (!allowedTags.has(el.tagName)) {
          const text = document.createTextNode(el.textContent || '');
          node.replaceChild(text, el);
        } else {
          for (const attr of Array.from(el.attributes)) {
            el.removeAttribute(attr.name);
          }
          cleanNode(el);
        }
      }
    }
  };

  cleanNode(container);
  return container.innerHTML;
}

/**
 * Formats an ISO timestamp into a clean, readable date label.
 */
export function formatNoteDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}
