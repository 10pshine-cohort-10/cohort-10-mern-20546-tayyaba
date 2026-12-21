import sanitizeHtml from 'sanitize-html';

const ALLOWED = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'mark', 'code', 'pre', 'blockquote',
    'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'a', 'hr', 'label', 'input', 'div', 'span'],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    ul: ['data-type'],
    li: ['data-type', 'data-checked'],
    input: ['type', 'checked', 'disabled'],
    mark: ['data-color'],
    code: ['class'],
    pre: ['class'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer nofollow', target: '_blank' }) },
};

/** Removes scripts, event handlers and unknown tags from editor HTML (XSS protection). */
export const sanitizeRichText = (html = '') => sanitizeHtml(String(html), ALLOWED);

/** Converts rich-text HTML into collapsed plain text for search and previews. */
export const toPlainText = (html = '') =>
  sanitizeHtml(String(html).replace(/<\/(p|h[1-6]|li|blockquote|pre)>|<br\s*\/?>/gi, '$& '), { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
