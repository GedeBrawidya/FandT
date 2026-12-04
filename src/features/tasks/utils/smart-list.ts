export interface SmartListResult {
  value: string
  cursor: number
}

const BULLET_LINE_RE = /^([ \t]*)• (.*)$/
const NUMBERED_LINE_RE = /^([ \t]*)(\d+)\. (.*)$/

/**
 * Handles Enter key / newline insertion for WhatsApp-style bullet (`• `)
 * and numbered (`1. `) lists inside a plain-text textarea.
 */
export function handleSmartListNewline(
  textBeforeNewline: string,
  textAfterNewline: string,
): SmartListResult | null {
  const lastNewlineIdx = textBeforeNewline.lastIndexOf('\n')
  const lineStart = lastNewlineIdx + 1
  const currentLine = textBeforeNewline.slice(lineStart)

  const bulletMatch = currentLine.match(BULLET_LINE_RE)
  if (bulletMatch) {
    const [, indent, content] = bulletMatch
    if (content.trim() === '') {
      // Exit list when pressing Enter on an empty bullet line
      const nextBefore = textBeforeNewline.slice(0, lineStart)
      return {
        value: nextBefore + textAfterNewline,
        cursor: nextBefore.length,
      }
    }
    const insertion = `\n${indent}• `
    const nextBefore = textBeforeNewline + insertion
    return {
      value: nextBefore + textAfterNewline,
      cursor: nextBefore.length,
    }
  }

  const numMatch = currentLine.match(NUMBERED_LINE_RE)
  if (numMatch) {
    const [, indent, numStr, content] = numMatch
    if (content.trim() === '') {
      // Exit list when pressing Enter on an empty numbered line
      const nextBefore = textBeforeNewline.slice(0, lineStart)
      return {
        value: nextBefore + textAfterNewline,
        cursor: nextBefore.length,
      }
    }
    const nextNum = Number(numStr) + 1
    const insertion = `\n${indent}${nextNum}. `
    const nextBefore = textBeforeNewline + insertion
    return {
      value: nextBefore + textAfterNewline,
      cursor: nextBefore.length,
    }
  }

  return null
}

/**
 * Transforms `- ` or `* ` at the start of a line into `• `, and handles
 * mobile-IME newline insertions for list continuation.
 */
export function applySmartListOnChange(
  prevValue: string,
  nextValue: string,
  cursor: number,
): SmartListResult | null {
  if (cursor < 0 || cursor > nextValue.length) return null

  // Mobile IME fallback: a single newline was inserted directly via onChange
  if (
    nextValue.length === prevValue.length + 1 &&
    cursor > 0 &&
    nextValue[cursor - 1] === '\n'
  ) {
    return handleSmartListNewline(
      nextValue.slice(0, cursor - 1),
      nextValue.slice(cursor),
    )
  }

  // Convert "- " or "* " at the start of the current line into "• "
  const beforeCursor = nextValue.slice(0, cursor)
  const lastNewlineIdx = beforeCursor.lastIndexOf('\n')
  const lineStart = lastNewlineIdx + 1
  const lineUpToCursor = beforeCursor.slice(lineStart)

  const triggerMatch = lineUpToCursor.match(/^([ \t]*)[-*] $/)
  if (triggerMatch) {
    const indent = triggerMatch[1]
    const replacement = `${indent}• `
    const nextBefore = beforeCursor.slice(0, lineStart) + replacement
    return {
      value: nextBefore + nextValue.slice(cursor),
      cursor: nextBefore.length,
    }
  }

  return null
}
