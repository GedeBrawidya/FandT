-- =============================================================
-- 0007_finance_integrity.sql  –  Transfer constraints, unique bill
--   payments per period, and atomic pay_bill_atomic RPC
-- =============================================================

-- 1. Enforce valid transfer wallet pairs (different non-null wallets)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'transactions_transfer_wallets_check'
  ) then
    alter table public.transactions
      add constraint transactions_transfer_wallets_check
      check (
        type <> 'transfer'
        or (
          wallet_id is not null
          and to_wallet_id is not null
          and wallet_id <> to_wallet_id
        )
      ) not valid;
  end if;
end $$;

-- 2. Prevent duplicate bill payments for the same bill and period
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'bill_payments_bill_period_unique'
  ) then
    alter table public.bill_payments
      add constraint bill_payments_bill_period_unique
      unique (bill_id, period_start);
  end if;
end $$;

-- 3. Atomic bill payment RPC (creates expense transaction + bill_payment in one DB transaction)
create or replace function public.pay_bill_atomic(
  p_bill_id      uuid,
  p_wallet_id    uuid,
  p_amount       bigint,
  p_period_start date,
  p_occurred_on  date
)
returns table (
  transaction_id uuid,
  payment_id     uuid
)
security definer
set search_path = public
language plpgsql
as $$
declare
  v_user_id     uuid := auth.uid();
  v_bill_name   text;
  v_category_id uuid;
  v_tx_id       uuid;
  v_pay_id      uuid;
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal pembayaran harus lebih dari 0';
  end if;

  select b.name, b.category_id
  into v_bill_name, v_category_id
  from public.bills b
  where b.id = p_bill_id and b.user_id = v_user_id;

  if not found then
    raise exception 'Tagihan tidak ditemukan atau bukan milik pengguna';
  end if;

  if not exists (
    select 1 from public.wallets w
    where w.id = p_wallet_id and w.user_id = v_user_id and w.is_archived = false
  ) then
    raise exception 'Dompet tidak ditemukan atau sudah diarsipkan';
  end if;

  insert into public.transactions (
    user_id, type, amount, wallet_id, category_id, bill_id, occurred_on, note
  ) values (
    v_user_id,
    'expense',
    p_amount,
    p_wallet_id,
    v_category_id,
    p_bill_id,
    p_occurred_on,
    case
      when v_bill_name is not null then 'Pembayaran tagihan: ' || v_bill_name
      else 'Pembayaran tagihan rutin'
    end
  )
  returning id into v_tx_id;

  insert into public.bill_payments (bill_id, period_start, transaction_id)
  values (p_bill_id, p_period_start, v_tx_id)
  returning id into v_pay_id;

  return query select v_tx_id, v_pay_id;
end;
$$;

revoke all on function public.pay_bill_atomic(uuid, uuid, bigint, date, date) from public, anon;
grant execute on function public.pay_bill_atomic(uuid, uuid, bigint, date, date) to authenticated, service_role;
