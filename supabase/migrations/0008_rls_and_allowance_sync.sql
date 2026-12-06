-- =============================================================
-- 0008_rls_and_allowance_sync.sql  –  Enforce FK ownership in RLS,
--   explicit WITH CHECK on child tables, and sync get_daily_allowance
-- =============================================================

-- 1. Enforce FK ownership on transactions (prevent cross-user wallet/category/bill references)
drop policy if exists "own_transactions" on public.transactions;
create policy "own_transactions" on public.transactions
  for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (wallet_id is null or exists (select 1 from public.wallets w where w.id = wallet_id and w.user_id = auth.uid()))
    and (to_wallet_id is null or exists (select 1 from public.wallets w where w.id = to_wallet_id and w.user_id = auth.uid()))
    and (category_id is null or exists (select 1 from public.categories c where c.id = category_id and c.user_id = auth.uid()))
    and (bill_id is null or exists (select 1 from public.bills b where b.id = bill_id and b.user_id = auth.uid()))
  );

-- 2. Explicit WITH CHECK on child tables
drop policy if exists "own_bill_payments" on public.bill_payments;
create policy "own_bill_payments" on public.bill_payments
  for all
  using (bill_id in (select id from public.bills where user_id = auth.uid()))
  with check (bill_id in (select id from public.bills where user_id = auth.uid()));

drop policy if exists "own_subtasks" on public.subtasks;
create policy "own_subtasks" on public.subtasks
  for all
  using (task_id in (select id from public.tasks where user_id = auth.uid()))
  with check (task_id in (select id from public.tasks where user_id = auth.uid()));

drop policy if exists "own_wishlist_contributions" on public.wishlist_contributions;
create policy "own_wishlist_contributions" on public.wishlist_contributions
  for all
  using (item_id in (select id from public.wishlist_items where user_id = auth.uid()))
  with check (item_id in (select id from public.wishlist_items where user_id = auth.uid()));

-- 3. Sync get_daily_allowance RPC with client realizedSavings calculation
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
  v_realized_savings     bigint;
  v_remaining_savings    bigint;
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

  select coalesce(sum(wb.balance), 0)::bigint into v_total_saldo
  from public.get_wallet_balances(auth.uid()) wb
  where lower(trim(wb.name)) <> 'tabungan';

  -- Net transfers into Tabungan during active period (excluding auto-rollover)
  select greatest(0, coalesce(sum(
    case
      when w_to.id is not null and lower(trim(w_to.name)) = 'tabungan' then t.amount
      else 0
    end
    -
    case
      when w_from.id is not null and lower(trim(w_from.name)) = 'tabungan' then t.amount
      else 0
    end
  ), 0))::bigint into v_realized_savings
  from public.transactions t
  left join public.wallets w_to on w_to.id = t.to_wallet_id and w_to.user_id = auth.uid()
  left join public.wallets w_from on w_from.id = t.wallet_id and w_from.user_id = auth.uid()
  where t.user_id = auth.uid()
    and t.type = 'transfer'
    and t.deleted_at is null
    and t.occurred_on between v_period.start_date and v_period.end_date
    and coalesce(t.note, '') not like '[Auto Rollover Tabungan]%';

  v_remaining_savings := greatest(0, coalesce(v_period.savings_target, 0) - v_realized_savings);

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
  v_sisa_budget      := v_total_saldo - v_remaining_savings - v_tagihan_belum_bayar;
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

revoke all on function public.get_daily_allowance(uuid, date) from public, anon;
grant execute on function public.get_daily_allowance(uuid, date) to authenticated, service_role;
