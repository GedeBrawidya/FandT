import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import { router } from '@/app/router'
import { queryClient } from '@/lib/query-client'
import { toast } from '@/components/ui/use-toast'
import '@/index.css'

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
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
