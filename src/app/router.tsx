import { lazy, Suspense } from 'react'
import { createBrowserRouter, Link, Navigate, Outlet } from 'react-router-dom'
import { AuthProvider } from '@/app/auth'
import { AppShell } from '@/app/shell'
import { Toaster } from '@/components/ui/toast'
import { GlobalConfirmDialog } from '@/components/ui/confirm-dialog'
import { Loader2 } from 'lucide-react'

import { LoginPage } from '@/features/auth/login-page'

function lazyWithRetry<T extends React.ComponentType<Record<string, never>>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(() =>
    factory().catch((error) => {
      const storageKey = 'fandt_chunk_reload'
      const hasReloaded = sessionStorage.getItem(storageKey)
      if (!hasReloaded) {
        sessionStorage.setItem(storageKey, 'true')
        window.location.reload()
      }
      throw error
    }),
  )
}

const DashboardPage = lazyWithRetry(() =>
  import('@/features/dashboard/dashboard-page').then((m) => ({ default: m.DashboardPage })),
)
const FinancePage = lazyWithRetry(() =>
  import('@/features/finance/finance-page').then((m) => ({ default: m.FinancePage })),
)
const TransactionsPage = lazyWithRetry(() =>
  import('@/features/finance/transactions-page').then((m) => ({ default: m.TransactionsPage })),
)
const BillsPage = lazyWithRetry(() =>
  import('@/features/finance/bills-page').then((m) => ({ default: m.BillsPage })),
)
const WalletsPage = lazyWithRetry(() =>
  import('@/features/finance/wallets-page').then((m) => ({ default: m.WalletsPage })),
)
const FinanceSettingsPage = lazyWithRetry(() =>
  import('@/features/finance/finance-settings-page').then((m) => ({ default: m.FinanceSettingsPage })),
)
const TasksPage = lazyWithRetry(() =>
  import('@/features/tasks/tasks-page').then((m) => ({ default: m.TasksPage })),
)
const ProductivityPage = lazyWithRetry(() =>
  import('@/features/productivity/productivity-page').then((m) => ({ default: m.ProductivityPage })),
)
const NoteEditorPage = lazyWithRetry(() =>
  import('@/features/notes/note-editor-page').then((m) => ({ default: m.NoteEditorPage })),
)
const TaskDetailPage = lazyWithRetry(() =>
  import('@/features/tasks/task-detail-page').then((m) => ({ default: m.TaskDetailPage })),
)
const CalendarPage = lazyWithRetry(() =>
  import('@/features/calendar/calendar-page').then((m) => ({ default: m.CalendarPage })),
)
const WishlistPage = lazyWithRetry(() =>
  import('@/features/wishlist/wishlist-page').then((m) => ({ default: m.WishlistPage })),
)
const SettingsPage = lazyWithRetry(() =>
  import('@/features/settings/settings-page').then((m) => ({ default: m.SettingsPage })),
)

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 size={24} className="animate-spin text-amber-500" />
    </div>
  )
}

function PageErrorBoundary() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="lisso-card p-6 max-w-sm w-full text-center space-y-3">
        <p className="text-sm font-bold text-stone-900 dark:text-stone-100">Halaman gagal dimuat</p>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Terjadi pembaruan aplikasi atau gangguan jaringan. Silakan muat ulang halaman.
        </p>
        <button
          type="button"
          onClick={() => {
            sessionStorage.removeItem('fandt_chunk_reload')
            window.location.reload()
          }}
          className="lisso-btn-black text-xs w-full py-2.5"
        >
          Muat Ulang Halaman
        </button>
      </div>
    </div>
  )
}

function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="lisso-card p-6 max-w-sm w-full text-center space-y-3">
        <p className="text-2xl font-black text-stone-900 dark:text-stone-100">404</p>
        <p className="text-sm font-bold text-stone-900 dark:text-stone-100">Halaman tidak ditemukan</p>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Alamat yang kamu buka tidak tersedia atau sudah dipindahkan.
        </p>
        <Link to="/" className="lisso-btn-black text-xs w-full py-2.5 inline-flex justify-center">
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  )
}

function withSuspense(element: React.ReactNode) {
  return <Suspense fallback={<PageFallback />}>{element}</Suspense>
}

export const router = createBrowserRouter([
  {
    element: (
      <AuthProvider>
        <Outlet />
        <Toaster />
        <GlobalConfirmDialog />
      </AuthProvider>
    ),
    errorElement: <PageErrorBoundary />,
    children: [
      {
        path: '/login',
        element: <LoginPage />,
      },
      {
        path: '/',
        element: <AppShell />,
        errorElement: <PageErrorBoundary />,
        children: [
          { index: true, element: withSuspense(<DashboardPage />) },
          { path: 'finance', element: withSuspense(<FinancePage />) },
          { path: 'finance/transactions', element: withSuspense(<TransactionsPage />) },
          { path: 'finance/bills', element: withSuspense(<BillsPage />) },
          { path: 'finance/wallets', element: withSuspense(<WalletsPage />) },
          { path: 'finance/settings', element: withSuspense(<FinanceSettingsPage />) },
          { path: 'tasks', element: withSuspense(<TasksPage />) },
          { path: 'productivity', element: withSuspense(<ProductivityPage />) },
          { path: 'notes/new', element: withSuspense(<NoteEditorPage />) },
          { path: 'notes/:id', element: withSuspense(<NoteEditorPage />) },
          { path: 'tasks/:id', element: withSuspense(<TaskDetailPage />) },
          { path: 'calendar', element: withSuspense(<CalendarPage />) },
          { path: 'wishlist', element: withSuspense(<WishlistPage />) },
          { path: 'settings', element: withSuspense(<SettingsPage />) },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
