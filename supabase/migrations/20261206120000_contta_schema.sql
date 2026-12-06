-- Contta: finanças pessoais. Vive no mesmo projeto Supabase do Ritmo, por
-- isso toda tabela e função leva o prefixo contta_. Cada linha pertence a um
-- usuário e as políticas de RLS só deixam cada um ver e mudar o que é seu.
--
-- Valores em reais com sinal: positivo entra, negativo sai.
-- kind separa o que conta como gasto, entrada ou transferência (pagamento de
-- fatura, aplicação, transferência entre contas próprias), que não entra nos
-- totais do mês.

create table public.contta_items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  connector_name text,
  connector_image_url text,
  connector_color text,
  status text,
  pluggy_updated_at timestamptz,
  last_synced_at timestamptz,
  last_sync_error text,
  created_at timestamptz not null default now()
);

create table public.contta_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  icon text not null default 'tag',
  kind text not null check (kind in ('expense', 'income', 'transfer')),
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.contta_accounts (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id uuid references public.contta_items on delete cascade,
  type text not null check (type in ('bank', 'credit', 'cash')),
  subtype text,
  name text not null,
  institution text,
  number text,
  balance numeric(14, 2) not null default 0,
  currency text not null default 'BRL',
  credit_limit numeric(14, 2),
  available_credit_limit numeric(14, 2),
  bill_close_date date,
  bill_due_date date,
  updated_at timestamptz not null default now()
);

create table public.contta_transactions (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  account_id text not null references public.contta_accounts on delete cascade,
  source text not null check (source in ('pluggy', 'manual')),
  date date not null,
  description text not null check (char_length(description) <= 200),
  amount numeric(14, 2) not null,
  kind text not null check (kind in ('expense', 'income', 'transfer')),
  category_id uuid references public.contta_categories on delete set null,
  category_locked boolean not null default false,
  pluggy_category text,
  installment_number int,
  total_installments int,
  bill_id text,
  status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index contta_transactions_user_date on public.contta_transactions (user_id, date desc);
create index contta_transactions_account on public.contta_transactions (account_id);
create index contta_transactions_category on public.contta_transactions (category_id);

create table public.contta_bills (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  account_id text not null references public.contta_accounts on delete cascade,
  due_date date not null,
  close_date date,
  total_amount numeric(14, 2) not null,
  minimum_payment numeric(14, 2),
  updated_at timestamptz not null default now()
);

create index contta_bills_account on public.contta_bills (account_id, due_date desc);

create table public.contta_investments (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id uuid not null references public.contta_items on delete cascade,
  name text not null,
  type text,
  subtype text,
  balance numeric(14, 2) not null default 0,
  issuer text,
  institution text,
  updated_at timestamptz not null default now()
);

create table public.contta_budgets (
  category_id uuid primary key references public.contta_categories on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  monthly_limit numeric(14, 2) not null check (monthly_limit > 0),
  updated_at timestamptz not null default now()
);

create table public.contta_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  pattern text not null check (char_length(pattern) between 2 and 80),
  category_id uuid not null references public.contta_categories on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, pattern)
);

-- Row level security: one policy per table, for every command.
do $$
declare
  t text;
begin
  foreach t in array array[
    'contta_items', 'contta_categories', 'contta_accounts',
    'contta_transactions', 'contta_bills', 'contta_investments',
    'contta_budgets', 'contta_rules'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated '
      || 'using (user_id = (select auth.uid())) '
      || 'with check (user_id = (select auth.uid()))',
      t
    );
    execute format('create index if not exists %I on public.%I (user_id)', t || '_user', t);
  end loop;
end
$$;

-- Default categories and the "Dinheiro" account, created on first sign in.
-- Runs as the caller, so RLS still applies.
create or replace function public.contta_ensure_defaults()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  if not exists (select 1 from public.contta_categories where user_id = uid) then
    insert into public.contta_categories (name, color, icon, kind, position) values
      ('Moradia', '#8EC9F0', 'home', 'expense', 1),
      ('Alimentação', '#F9B26B', 'food', 'expense', 2),
      ('Transporte', '#F5DC7A', 'car', 'expense', 3),
      ('Compras', '#B9A8F5', 'bag', 'expense', 4),
      ('Lazer', '#8ED9B8', 'play', 'expense', 5),
      ('Saúde', '#F29BC4', 'heart', 'expense', 6),
      ('Outros', '#D8D5CE', 'tag', 'expense', 7),
      ('Renda', '#D7F26B', 'income', 'income', 8),
      ('Transferências', '#E4E1DA', 'transfer', 'transfer', 9);
  end if;

  insert into public.contta_accounts (id, type, name, institution)
  values ('cash:' || uid::text, 'cash', 'Dinheiro', 'Carteira')
  on conflict (id) do nothing;
end;
$$;

-- Saves "descriptions containing <pattern> go to <category>" and applies it
-- to every transaction that the user has not categorized by hand.
create or replace function public.contta_apply_rule(p_pattern text, p_category uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  normalized text := lower(trim(p_pattern));
  category_kind text;
  changed integer;
begin
  select kind into category_kind
  from public.contta_categories
  where id = p_category;
  if category_kind is null then
    raise exception 'category not found';
  end if;

  insert into public.contta_rules (pattern, category_id)
  values (normalized, p_category)
  on conflict (user_id, pattern) do update set category_id = excluded.category_id;

  update public.contta_transactions
  set category_id = p_category,
      kind = category_kind,
      updated_at = now()
  where not category_locked
    and position(normalized in lower(description)) > 0;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke execute on function public.contta_ensure_defaults() from anon, public;
revoke execute on function public.contta_apply_rule(text, uuid) from anon, public;
grant execute on function public.contta_ensure_defaults() to authenticated;
grant execute on function public.contta_apply_rule(text, uuid) to authenticated;
