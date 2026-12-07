import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useWallets, useWalletBalances, useDeleteWallet } from '@/features/finance/hooks/use-wallets'
import { useDailyAllowance, useBudgetPeriod } from '@/features/finance/hooks/use-allowance'
import { WalletForm } from '@/features/finance/components/wallet-form'
import { SavingsTransferDialog } from '@/features/finance/components/savings-transfer-dialog'
import { isSavingsWallet } from '@/features/finance/utils/savings-wallet'
import { formatRupiah } from '@/lib/format'
import type { Wallet } from '@/types/database'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { Edit2, Trash2, Wallet as WalletIcon, CreditCard, Smartphone, Plus, PiggyBank, ArrowRightLeft } from 'lucide-react'

export function WalletList() {
  const { data: wallets = [], isLoading: loadingWallets } = useWallets()
  const { data: balances = [], isLoading: loadingBalances } = useWalletBalances()
  const { data: allowance } = useDailyAllowance()
  const { data: period } = useBudgetPeriod()
  const deleteMutation = useDeleteWallet()

  const savingsTarget = period?.savings_target ?? allowance?.savings_target ?? 0
  const realizedSavings = allowance?.realized_savings ?? 0
  const remainingSavings = Math.max(0, savingsTarget - realizedSavings)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingWallet, setEditingWallet] = useState<(Wallet & { balance?: number }) | null>(null)
  const [transferSavingsWallet, setTransferSavingsWallet] = useState<Wallet | null>(null)

  const balanceMap = new Map<string, number>()
  for (const b of balances) {
    const key = b.wallet_id || b.id || ''
    if (key) balanceMap.set(key, b.balance)
  }

  const handleEdit = (wallet: Wallet) => {
    const currentBalance = balanceMap.get(wallet.id) ?? wallet.initial_balance ?? 0
    setEditingWallet({ ...wallet, balance: currentBalance })
    setIsFormOpen(true)
  }

  const handleAdd = () => {
    setEditingWallet(null)
    setIsFormOpen(true)
  }

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirmDialog({
      title: 'Hapus Dompet',
      description: `Hapus dompet "${name}" secara permanen? Riwayat transaksi yang sudah tercatat tetap tersimpan.`,
      confirmText: 'Hapus',
      cancelText: 'Batal',
      variant: 'destructive',
    })
    if (!ok) return
    try {
      await deleteMutation.mutateAsync(id)
    } catch {
      // handled by hook toast
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'bank':
        return <CreditCard size={18} className="text-sky-600 dark:text-sky-400" />
      case 'ewallet':
        return <Smartphone size={18} className="text-amber-600 dark:text-amber-400" />
      case 'cash':
      default:
        return <WalletIcon size={18} className="text-emerald-600 dark:text-emerald-400" />
    }
  }

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'bank':
        return <Badge variant="info">Bank</Badge>
      case 'ewallet':
        return <Badge variant="warning">E-Wallet</Badge>
      case 'cash':
      default:
        return <Badge variant="success">Tunai</Badge>
    }
  }

  if (loadingWallets || loadingBalances) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">Daftar Dompet</h2>
        <Button size="sm" onClick={handleAdd} className="gap-1.5">
          <Plus size={14} />
          <span>Tambah Dompet</span>
        </Button>
      </div>

      {wallets.length === 0 ? (
        <Card className="p-8 text-center flex flex-col items-center justify-center gap-3">
          <WalletIcon size={32} className="text-stone-400" />
          <p className="text-sm text-stone-500 dark:text-stone-400">Belum ada dompet aktif.</p>
          <Button size="sm" onClick={handleAdd}>
            Buat Dompet Pertama
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {wallets.map((wallet) => {
            const currentBalance = balanceMap.get(wallet.id) ?? wallet.initial_balance
            const isSavings = isSavingsWallet(wallet)

            return (
              <Card
                key={wallet.id}
                onClick={isSavings ? () => setTransferSavingsWallet(wallet) : undefined}
                className={`p-4 flex items-center justify-between gap-3 border border-stone-200/80 dark:border-white/[0.08] hover:border-stone-300 dark:hover:border-white/[0.16] transition-colors ${
                  isSavings ? 'cursor-pointer bg-emerald-50/40 dark:bg-emerald-950/15' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="p-2.5 rounded-2xl bg-stone-100 dark:bg-white/[0.05] border border-stone-200/80 dark:border-white/[0.08] shrink-0">
                    {isSavings ? (
                      <PiggyBank size={18} className="text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      getTypeIcon(wallet.type)
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {wallet.name}
                      </span>
                      {isSavings ? (
                        <Badge variant="success">Tabungan Fix</Badge>
                      ) : (
                        getTypeBadge(wallet.type)
                      )}
                    </div>
                    <p className="text-sm font-bold text-stone-900 dark:text-stone-100 tabular-nums mt-0.5 truncate">
                      {formatRupiah(currentBalance)}
                    </p>
                    {isSavings && savingsTarget > 0 && (
                      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400 tabular-nums mt-0.5 truncate">
                        Rencana periode: {formatRupiah(savingsTarget)}{' '}
                        <span className="text-stone-500 dark:text-stone-400">
                          {remainingSavings === 0
                            ? '(sudah disisihkan)'
                            : realizedSavings > 0
                              ? `(sisa ${formatRupiah(remainingSavings)})`
                              : '(belum disisihkan)'}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                {isSavings ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setTransferSavingsWallet(wallet)
                    }}
                    className="lisso-btn-secondary text-xs px-3 py-1.5 min-h-[34px] shrink-0 gap-1.5"
                    title="Transfer rencana tabungan atau tarik dana Tabungan Fix"
                  >
                    <ArrowRightLeft size={13} />
                    <span>Transfer Tabungan</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(wallet)}
                      aria-label={`Ubah ${wallet.name}`}
                      className="h-9 w-9 rounded-lg flex items-center justify-center text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
                      title="Ubah Dompet"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={deleteMutation.isPending}
                      onClick={() => handleDelete(wallet.id, wallet.name)}
                      aria-label={`Hapus ${wallet.name}`}
                      className="h-9 w-9 rounded-lg flex items-center justify-center text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors disabled:opacity-50"
                      title="Hapus Dompet"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <WalletForm
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        wallet={editingWallet}
      />

      <SavingsTransferDialog
        open={Boolean(transferSavingsWallet)}
        onClose={() => setTransferSavingsWallet(null)}
        savingsWallet={transferSavingsWallet}
        availableBalance={
          transferSavingsWallet
            ? balanceMap.get(transferSavingsWallet.id) ?? transferSavingsWallet.initial_balance
            : 0
        }
      />
    </div>
  )
}
