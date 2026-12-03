/**
 * Maps technical Supabase, network, or JavaScript errors into friendly,
 * non-technical Indonesian error messages for UI display and toasts.
 */
export function getFriendlyErrorMessage(
  error: unknown,
  fallback = 'Terjadi kendala saat memproses permintaan. Silakan coba lagi.',
): string {
  if (!error) return fallback

  const raw =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : ''

  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : ''

  const lower = raw.toLowerCase()

  if (!raw && !code) return fallback

  // Network / Offline errors
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('err_internet_disconnected')
  ) {
    return 'Koneksi internet terputus atau server tidak dapat dijangkau. Periksa jaringan kamu lalu coba lagi.'
  }

  // Auth & OAuth errors
  if (lower.includes('access_denied')) {
    return 'Login Google dibatalkan. Silakan coba masuk kembali.'
  }
  if (lower.includes('invalid api key') || lower.includes('no api key found')) {
    return 'Kunci API Supabase (VITE_SUPABASE_ANON_KEY) tidak valid. Periksa pengaturan environment di Vercel.'
  }
  if (lower.includes('user from sub claim') || lower.includes('session from session_id claim')) {
    return 'Sesi akun tidak ditemukan di server. Silakan coba masuk ulang.'
  }
  if (lower.includes('bad_jwt') || lower.includes('invalid jwt') || lower.includes('token is expired')) {
    return 'Token login tidak valid atau jam perangkat tidak sinkron. Pastikan jam/tanggal perangkat otomatis lalu coba lagi.'
  }
  if (lower.includes('flow_state_not_found') || lower.includes('invalid flow state')) {
    return 'Sesi verifikasi Google kedaluwarsa. Silakan coba masuk lagi.'
  }
  if (lower.includes('jwt expired') || lower.includes('invalid refresh token') || lower.includes('session not found')) {
    return 'Sesi login kamu sudah berakhir. Silakan keluar dan masuk kembali.'
  }
  if (lower.includes('not authenticated') || lower.includes('pengguna belum login') || lower.includes('belum masuk')) {
    return 'Kamu harus masuk terlebih dahulu untuk melakukan tindakan ini.'
  }
  if (lower.includes('database error saving new user')) {
    return 'Gagal menyiapkan profil awal akun baru. Silakan coba masuk lagi beberapa saat.'
  }
  if (lower.includes('provider is not enabled')) {
    return 'Metode login Google belum diaktifkan di konfigurasi server.'
  }

  // Database constraints & RLS
  if (code === '23505' || lower.includes('duplicate key') || lower.includes('already exists')) {
    return 'Data yang sama sudah terdaftar. Gunakan nama atau nilai lain.'
  }
  if (code === '23503' || lower.includes('foreign key constraint')) {
    return 'Data ini tidak bisa dihapus karena masih terhubung dengan transaksi atau catatan lain.'
  }
  if (code === '23514' || lower.includes('check constraint')) {
    return 'Nilai yang dimasukkan tidak valid. Periksa kembali input kamu.'
  }
  if (code === '42501' || lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'Kamu tidak memiliki akses untuk mengubah data ini.'
  }
  if (lower.includes('supabase client belum terkonfigurasi') || lower.includes('supabase not configured')) {
    return 'Konfigurasi database belum tersedia. Periksa pengaturan environment aplikasi.'
  }

  // Known friendly Indonesian messages thrown intentionally by app validation/APIs
  if (
    lower.includes('tidak ditemukan') ||
    lower.includes('wajib') ||
    lower.includes('harus') ||
    lower.includes('gagal') ||
    lower.includes('sudah') ||
    lower.includes('belum')
  ) {
    return raw
  }

  return fallback
}
