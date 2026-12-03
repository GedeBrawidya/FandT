-- =============================================================
-- 0005_improvements.sql  –  Schema fixes, cascading FKs, notes table & RLS hardening
-- =============================================================

-- 1. Add optional daily_cap column on budget_periods
alter table public.budget_periods
  add column if not exists daily_cap bigint not null default 0;

-- 2. Add missing cascading / set-null foreign key constraints
do $$
begin
  -- bill_payments.bill_id -> cascade on bill delete
  if exists (select 1 from pg_constraint where conname = 'bill_payments_bill_id_fkey') then
    alter table public.bill_payments drop constraint bill_payments_bill_id_fkey;
  end if;
  alter table public.bill_payments
    add constraint bill_payments_bill_id_fkey
    foreign key (bill_id) references public.bills(id) on delete cascade;

  -- bill_payments.transaction_id -> set null on transaction delete
  if exists (select 1 from pg_constraint where conname = 'bill_payments_transaction_id_fkey') then
    alter table public.bill_payments drop constraint bill_payments_transaction_id_fkey;
  end if;
  alter table public.bill_payments
    add constraint bill_payments_transaction_id_fkey
    foreign key (transaction_id) references public.transactions(id) on delete set null;

  -- bills.category_id -> set null
  if exists (select 1 from pg_constraint where conname = 'bills_category_id_fkey') then
    alter table public.bills drop constraint bills_category_id_fkey;
  end if;
  alter table public.bills
    add constraint bills_category_id_fkey
    foreign key (category_id) references public.categories(id) on delete set null;

  -- transactions.wallet_id, to_wallet_id, category_id -> set null
  if exists (select 1 from pg_constraint where conname = 'transactions_wallet_id_fkey') then
    alter table public.transactions drop constraint transactions_wallet_id_fkey;
  end if;
  alter table public.transactions
    add constraint transactions_wallet_id_fkey
    foreign key (wallet_id) references public.wallets(id) on delete set null;

  if exists (select 1 from pg_constraint where conname = 'transactions_to_wallet_id_fkey') then
    alter table public.transactions drop constraint transactions_to_wallet_id_fkey;
  end if;
  alter table public.transactions
    add constraint transactions_to_wallet_id_fkey
    foreign key (to_wallet_id) references public.wallets(id) on delete set null;

  if exists (select 1 from pg_constraint where conname = 'transactions_category_id_fkey') then
    alter table public.transactions drop constraint transactions_category_id_fkey;
  end if;
  alter table public.transactions
    add constraint transactions_category_id_fkey
    foreign key (category_id) references public.categories(id) on delete set null;

  -- transactions.bill_id -> set null
  if not exists (select 1 from pg_constraint where conname = 'transactions_bill_id_fkey') then
    alter table public.transactions
      add constraint transactions_bill_id_fkey
      foreign key (bill_id) references public.bills(id) on delete set null;
  end if;

  -- recurring_incomes.wallet_id -> set null
  if exists (select 1 from pg_constraint where conname = 'recurring_incomes_wallet_id_fkey') then
    alter table public.recurring_incomes drop constraint recurring_incomes_wallet_id_fkey;
  end if;
  alter table public.recurring_incomes
    add constraint recurring_incomes_wallet_id_fkey
    foreign key (wallet_id) references public.wallets(id) on delete set null;

  -- tasks.category_id -> set null
  if exists (select 1 from pg_constraint where conname = 'tasks_category_id_fkey') then
    alter table public.tasks drop constraint tasks_category_id_fkey;
  end if;
  alter table public.tasks
    add constraint tasks_category_id_fkey
    foreign key (category_id) references public.categories(id) on delete set null;
end $$;

-- 3. Add SELECT RLS policy for google_connections
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'google_connections' and policyname = 'own_google_connections_select'
  ) then
    create policy "own_google_connections_select" on public.google_connections
      for select using (user_id = auth.uid());
  end if;
end $$;

-- 4. Create notes table for synced user notes & docs
create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  title      text not null,
  content    text not null default '',
  cover_url  text,
  icon       text not null default '📝',
  tag        text not null default 'Notes'
);

alter table public.notes enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'notes' and policyname = 'own_notes'
  ) then
    create policy "own_notes" on public.notes
      for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;

drop trigger if exists trg_notes_updated_at on public.notes;
create trigger trg_notes_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

-- 5. Filter archived categories in get_spending_by_category RPC
create or replace function get_spending_by_category(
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
        and t.user_id      = p_user_id
  where c.user_id = p_user_id
    and c.kind    = 'expense'
    and c.is_archived = false
  group by c.id, c.name, c.color
  order by total desc;
end;
$$;

-- 6. Sync get_daily_allowance RPC with active wallet balances & unpaid period bills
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
  select * into v_period
  from public.budget_periods
  where user_id   = p_user_id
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

  -- Sum current balance across all active wallets (initial_balance + transactions)
  select coalesce(sum(wb.balance), 0)::bigint into v_total_saldo
  from public.get_wallet_balances(p_user_id) wb;

  -- Sum active bills not yet paid in the current period
  select coalesce(sum(b.amount), 0)::bigint into v_tagihan_belum_bayar
  from public.bills b
  where b.user_id   = p_user_id
    and b.is_active = true
    and not exists (
      select 1 from public.bill_payments bp
      where bp.bill_id = b.id
        and bp.period_start = v_period.start_date
    );

  -- Variable expenses today
  select coalesce(sum(t.amount), 0)::bigint into v_terpakai_hari_ini
  from public.transactions t
  where t.user_id    = p_user_id
    and t.type       = 'expense'
    and t.bill_id    is null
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
