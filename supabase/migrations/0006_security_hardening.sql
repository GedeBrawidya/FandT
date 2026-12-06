-- =============================================================
-- 0006_security_hardening.sql  –  Close IDOR on SECURITY DEFINER RPCs,
--   lock search_path, and revoke unnecessary anon privileges
-- =============================================================

-- ─── 1. Harden get_wallet_balances ───────────────────────────
create or replace function public.get_wallet_balances(
  p_user_id uuid
)
returns table (
  wallet_id uuid,
  name      text,
  type      text,
  balance   bigint
)
security definer
set search_path = public
language plpgsql
as $$
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  return query
  select
    w.id as wallet_id,
    w.name,
    w.type,
    (
      w.initial_balance
      + coalesce((
          select sum(t.amount)
          from public.transactions t
          where t.wallet_id  = w.id
            and t.type       = 'income'
            and t.deleted_at is null
        ), 0)
      - coalesce((
          select sum(t.amount)
          from public.transactions t
          where t.wallet_id  = w.id
            and t.type       = 'expense'
            and t.deleted_at is null
        ), 0)
      + coalesce((
          select sum(t.amount)
          from public.transactions t
          where t.to_wallet_id = w.id
            and t.type         = 'transfer'
            and t.deleted_at   is null
        ), 0)
      - coalesce((
          select sum(t.amount)
          from public.transactions t
          where t.wallet_id  = w.id
            and t.type       = 'transfer'
            and t.deleted_at is null
        ), 0)
    )::bigint as balance
  from public.wallets w
  where w.user_id     = auth.uid()
    and w.is_archived = false
  order by w.created_at;
end;
$$;

-- ─── 2. Harden get_spending_by_category ──────────────────────
create or replace function public.get_spending_by_category(
  p_user_id uuid,
  p_start   date,
  p_end     date
)
returns table (
  category_id uuid,
  name        text,
  color       text,
  total       bigint
)
security definer
set search_path = public
language plpgsql
as $$
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  return query
  select
    c.id    as category_id,
    c.name,
    c.color,
    coalesce(sum(t.amount), 0)::bigint as total
  from public.categories c
  left join public.transactions t
         on t.category_id  = c.id
        and t.type         = 'expense'
        and t.occurred_on  between p_start and p_end
        and t.deleted_at   is null
        and t.user_id      = auth.uid()
  where c.user_id     = auth.uid()
    and c.kind        = 'expense'
    and c.is_archived = false
  group by c.id, c.name, c.color
  order by total desc;
end;
$$;

-- ─── 3. Harden get_daily_allowance ───────────────────────────
create or replace function public.get_daily_allowance(
  p_user_id uuid,
  p_date    date
)
returns table (
  budget_variabel    bigint,
  sisa_budget        bigint,
  sisa_hari          int,
  jatah_harian       bigint,
  terpakai_hari_ini  bigint,
  sisa_hari_ini      bigint
)
security definer
set search_path = public
language plpgsql
as $$
declare
  v_period               public.budget_periods%rowtype;
  v_total_saldo          bigint;
  v_tagihan_belum_bayar  bigint;
  v_terpakai_hari_ini    bigint;
  v_sisa_hari            int;
  v_sisa_budget          bigint;
  v_budget_awal_hari     bigint;
  v_auto_jatah           bigint;
  v_jatah_harian         bigint;
  v_sisa_hari_ini        bigint;
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select * into v_period
  from public.budget_periods
  where user_id    = auth.uid()
    and start_date <= p_date
    and end_date   >= p_date
  order by start_date desc
  limit 1;

  if not found then
    return query select
      0::bigint, 0::bigint, 0::int,
      0::bigint, 0::bigint, 0::bigint;
    return;
  end if;

  -- Exclude system Tabungan wallet from spendable wallet balance
  select coalesce(sum(wb.balance), 0)::bigint into v_total_saldo
  from public.get_wallet_balances(auth.uid()) wb
  where lower(trim(wb.name)) <> 'tabungan';

  select coalesce(sum(b.amount), 0)::bigint into v_tagihan_belum_bayar
  from public.bills b
  where b.user_id   = auth.uid()
    and b.is_active = true
    and not exists (
      select 1 from public.bill_payments bp
      where bp.bill_id      = b.id
        and bp.period_start = v_period.start_date
    );

  select coalesce(sum(t.amount), 0)::bigint into v_terpakai_hari_ini
  from public.transactions t
  where t.user_id     = auth.uid()
    and t.type        = 'expense'
    and t.bill_id     is null
    and t.occurred_on = p_date
    and t.deleted_at  is null;

  v_sisa_hari        := greatest(1, (v_period.end_date - p_date)::int + 1);
  v_sisa_budget      := v_total_saldo - v_period.savings_target - v_tagihan_belum_bayar;
  v_budget_awal_hari := v_sisa_budget + v_terpakai_hari_ini;
  v_auto_jatah       := greatest(0, floor(v_budget_awal_hari::numeric / v_sisa_hari)::bigint);
  v_jatah_harian     := case
                          when coalesce(v_period.daily_cap, 0) > 0 then v_period.daily_cap
                          else v_auto_jatah
                        end;
  v_sisa_hari_ini    := v_jatah_harian - v_terpakai_hari_ini;

  return query select
    v_sisa_budget,
    v_sisa_budget,
    v_sisa_hari,
    v_jatah_harian,
    v_terpakai_hari_ini,
    v_sisa_hari_ini;
end;
$$;

-- ─── 4. Least-privilege permissions ──────────────────────────
revoke all on function public.get_wallet_balances(uuid) from public, anon;
revoke all on function public.get_spending_by_category(uuid, date, date) from public, anon;
revoke all on function public.get_daily_allowance(uuid, date) from public, anon;

grant execute on function public.get_wallet_balances(uuid) to authenticated, service_role;
grant execute on function public.get_spending_by_category(uuid, date, date) to authenticated, service_role;
grant execute on function public.get_daily_allowance(uuid, date) to authenticated, service_role;

-- Revoke overly broad anon table/trigger grants from 0003/0004
revoke all on table public.profiles from anon;
revoke all on table public.wallets from anon;
revoke all on table public.categories from anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
