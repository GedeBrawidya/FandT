import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import { router } from '@/app/router'
import { queryClient } from '@/lib/query-client'
import { toast } from '@/components/ui/use-toast'
import '@/index.css'

function isOAuthCallbackInProgress(): boolean {
  if (typeof window === 'undefined') return false
  const { hash, search } = window.location
  return (
    hash.includes('access_token=') ||
    hash.includes('refresh_token=') ||
    search.includes('code=')
  )
}

function isUserTyping(): boolean {
  if (typeof document === 'undefined') return false
  const el = document.activeElement as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

const updateSW = registerSW({
  immediate: true,
  onNeedReload() {
    // Never interrupt an active Google OAuth redirect or active form input with a page reload
    if (isOAuthCallbackInProgress()) return
    if (isUserTyping()) {
      toast({
        title: 'Versi baru tersedia',
        description: 'Muat ulang halaman setelah selesai mengetik untuk memakai versi terbaru.',
        variant: 'default',
        duration: 5000,
      })
      return
    }
    window.location.reload()
  },
  onNeedRefresh() {
    if (isOAuthCallbackInProgress()) return
    toast({
      title: 'Pembaruan aplikasi tersedia',
      description: 'Memperbarui ke versi terbaru...',
      variant: 'default',
      duration: 2500,
    })
    void updateSW(true)
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
