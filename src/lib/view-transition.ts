import { flushSync } from 'react-dom'
import type { CSSProperties } from 'react'

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => {
    finished: Promise<void>
    ready: Promise<void>
    updateCallbackDone: Promise<void>
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Runs a state update inside the browser's View Transitions API when available,
 * flushing React DOM updates synchronously so shared-element snapshots match.
 */
export function runViewTransition(update: () => void): void {
  const doc = typeof document !== 'undefined' ? (document as DocumentWithViewTransition) : null
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    update()
    return
  }

  doc.startViewTransition(() => {
    flushSync(update)
  })
}

/**
 * Returns inline style for a shared-element `view-transition-name`.
 */
export function sharedElementStyle(name: string | undefined | null): CSSProperties | undefined {
  if (!name || prefersReducedMotion()) return undefined
  return { viewTransitionName: name } as CSSProperties
}
