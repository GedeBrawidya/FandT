import { describe, it, expect } from 'vitest'
import { sanitizeNoteHtml } from './sanitize-html'

describe('sanitizeNoteHtml', () => {
  it('preserves safe rich-text formatting tags', () => {
    const input = '<h2>Judul</h2><p>Halo <b>dunia</b> &amp; <i>catatan</i></p><ul><li>Item 1</li></ul>'
    expect(sanitizeNoteHtml(input)).toBe(input)
  })

  it('strips script tags and inline event handlers (XSS)', () => {
    const dirty = '<p>Aman</p><script>alert(1)</script><img src="x" onerror="alert(2)">'
    const clean = sanitizeNoteHtml(dirty)
    expect(clean).toBe('<p>Aman</p>')
    expect(clean).not.toContain('script')
    expect(clean).not.toContain('onerror')
  })

  it('neutralizes javascript: links', () => {
    const dirty = '<a href="javascript:alert(1)">Klik</a>'
    const clean = sanitizeNoteHtml(dirty)
    expect(clean).not.toContain('javascript:')
  })
})
