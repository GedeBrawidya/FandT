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
