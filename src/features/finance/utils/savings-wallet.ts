export const SAVINGS_WALLET_NAME = 'Tabungan'
export const AUTO_ROLLOVER_NOTE_PREFIX = '[Auto Rollover Tabungan]'

export function isSavingsWallet(wallet: { name?: string | null } | null | undefined): boolean {
  if (!wallet?.name) return false
  return wallet.name.trim().toLowerCase() === SAVINGS_WALLET_NAME.toLowerCase()
}
