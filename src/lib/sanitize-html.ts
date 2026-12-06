import DOMPurify from 'dompurify'

const ALLOWED_TAGS = [
  'b',
  'strong',
  'i',
  'em',
  'u',
  'h1',
  'h2',
  'h3',
  'p',
  'br',
  'div',
  'span',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
]

const ALLOWED_ATTR = ['href', 'target', 'rel']

/**
 * Sanitizes rich-text note HTML to prevent stored/reflected XSS while preserving formatting tags.
 */
export function sanitizeNoteHtml(html: string): string {
  if (!html) return ''
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  })
}
