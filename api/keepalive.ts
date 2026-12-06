/**
 * Vercel Serverless Function to keep the Supabase project active.
 * Performs a lightweight read-only query against PostgREST (`profiles` with RLS)
 * so Supabase registers database activity and does not pause due to inactivity.
 */
export async function GET(request: Request): Promise<Response> {
  const cronSecret = process.env.CRON_SECRET
  const authHeader = request.headers.get('authorization')
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 })
  }

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
  const supabaseAnonKey =
    process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    return Response.json(
      { ok: false, error: 'Missing Supabase environment variables' },
      { status: 500 },
    )
  }

  try {
    const targetUrl = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/profiles?select=id&limit=1`
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
    })

    if (!response.ok) {
      const details = await response.text()
      console.error('Supabase keepalive failed:', response.status, details)
      return Response.json(
        {
          ok: false,
          status: response.status,
          error: 'Supabase keepalive request failed',
        },
        { status: 502 },
      )
    }

    return Response.json({
      ok: true,
      status: response.status,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Supabase keepalive error:', error)
    return Response.json(
      {
        ok: false,
        error: 'Internal keepalive error',
      },
      { status: 500 },
    )
  }
}
