import { describe, it, expect } from 'vitest'
import { getFriendlyErrorMessage } from './errors'

describe('getFriendlyErrorMessage', () => {
  it('maps network failures to friendly Indonesian message', () => {
    expect(getFriendlyErrorMessage(new Error('Failed to fetch'))).toContain('Koneksi internet')
  })

  it('maps Postgres duplicate key errors', () => {
    expect(getFriendlyErrorMessage({ code: '23505', message: 'duplicate key value' })).toContain(
      'sudah terdaftar',
    )
  })

  it('maps foreign key violation errors', () => {
    expect(getFriendlyErrorMessage({ code: '23503', message: 'violates foreign key constraint' })).toContain(
      'tidak bisa dihapus',
    )
  })

  it('returns fallback for unknown technical errors', () => {
    const fallback = 'Gagal menyimpan.'
    expect(getFriendlyErrorMessage(new Error('unexpected internal xyz token'), fallback)).toBe(fallback)
  })
})
