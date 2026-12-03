import { useState } from 'react'
import { useTransactions } from '@/features/finance/hooks/use-transactions'
import { formatTransactionsToCSV, downloadCSV } from '@/features/finance/api/export'
import { getJakartaDateStr } from '@/lib/format'
import { toast } from '@/components/ui/use-toast'
import { Download, Loader2 } from 'lucide-react'

export function CSVExportButton({ className }: { className?: string }) {
  const { data: transactions = [], isLoading } = useTransactions({})
  const [exporting, setExporting] = useState(false)

  const handleExport = () => {
    if (transactions.length === 0) {
      toast({
        title: 'Belum ada transaksi',
        description: 'Catat minimal satu transaksi sebelum mengunduh CSV.',
        variant: 'warning',
      })
      return
    }
    setExporting(true)
    try {
      const csv = formatTransactionsToCSV(transactions)
      const filename = `transaksi-${getJakartaDateStr(new Date())}.csv`
      downloadCSV(filename, csv)
      toast({
        title: 'Ekspor CSV berhasil',
        description: `${transactions.length} transaksi berhasil diunduh.`,
        variant: 'success',
      })
    } finally {
      setTimeout(() => setExporting(false), 500)
    }
  }

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={isLoading || exporting}
      className={`lisso-btn-secondary text-xs gap-1.5 ${className ?? ''}`}
      title="Ekspor transaksi ke format CSV"
    >
      {exporting ? (
        <Loader2 size={14} className="animate-spin text-stone-500" />
      ) : (
        <Download size={14} />
      )}
      <span>{exporting ? 'Mengekspor...' : 'Ekspor CSV'}</span>
    </button>
  )
}
