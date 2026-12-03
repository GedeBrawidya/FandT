import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getWishlistItems,
  createWishlistItem,
  updateWishlistItem,
  deleteWishlistItem,
  addWishlistContribution,
} from '@/features/wishlist/api/wishlist'
import type { WishlistItem } from '@/types/database'
import { toast } from '@/components/ui/use-toast'
import { getFriendlyErrorMessage } from '@/lib/errors'

export function useWishlist() {
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['wishlist-items'],
    queryFn: getWishlistItems,
  })

  const createMutation = useMutation({
    mutationFn: createWishlistItem,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist-items'] })
      toast({
        title: 'Target impian ditambahkan',
        description: 'Mulai menabung untuk mewujudkan target barumu!',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menambahkan target impian',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<WishlistItem> }) =>
      updateWishlistItem(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist-items'] })
      toast({
        title: 'Target impian diperbarui',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal memperbarui target impian',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteWishlistItem,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist-items'] })
      toast({
        title: 'Target impian dihapus',
        variant: 'default',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menghapus target impian',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  const depositMutation = useMutation({
    mutationFn: addWishlistContribution,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist-items'] })
      toast({
        title: 'Setoran tabungan dicatat',
        description: 'Progres menuju target impianmu makin dekat!',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal mencatat setoran tabungan',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  return {
    items: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    createItem: createMutation,
    updateItem: updateMutation,
    deleteItem: deleteMutation,
    addDeposit: depositMutation,
  }
}
