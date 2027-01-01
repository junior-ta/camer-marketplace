-- Adds delivery and cost details to orders.
-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Safe to run again: existing columns are skipped and no data is changed.
-- Orders placed before this stay NULL in these columns.
alter table public.orders
  add column if not exists shipping_name    text,
  add column if not exists shipping_address jsonb,
  add column if not exists shipping_amount  numeric(10, 2),
  add column if not exists tax_amount       numeric(10, 2);

-- Make the Supabase API pick up the new columns right away
notify pgrst, 'reload schema';
