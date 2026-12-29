-- Household budget: one household, its members, and everything they track.
-- Access rule: a signed-in person can read and write only their own household's rows.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create type public.flow as enum ('income', 'expense');
create type public.pay_method as enum ('credit_card', 'debit_card', 'bank_transfer', 'direct_debit', 'cash', 'app', 'check', 'other');

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  currency text not null default 'ILS' check (currency in ('ILS', 'USD', 'EUR', 'GBP')),
  monthly_savings_target numeric(12,2) not null default 0 check (monthly_savings_target >= 0),
  updated_at timestamptz not null default now()
);

create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, user_id)
);

-- Invite codes are single use. Members can see their own household's codes.
create table public.invites (
  code text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);
create index on public.invites (household_id);
create index on public.invites (created_by);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  kind public.flow not null,
  key text,                       -- built-in category, named by the app in either language
  name text check (char_length(name) between 1 and 40),
  icon text not null default '📦' check (char_length(icon) <= 16),
  monthly_budget numeric(12,2) check (monthly_budget > 0),
  sort int not null default 100,
  archived boolean not null default false,
  updated_at timestamptz not null default now(),
  check (key is not null or name is not null),
  unique (household_id, id, kind)
);

create table public.recurring (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  kind public.flow not null,
  name text not null check (char_length(name) between 1 and 80),
  amount numeric(12,2) not null check (amount > 0),
  category_id uuid not null,
  paid_by uuid,                   -- null means joint
  method public.pay_method not null default 'credit_card',
  start_date date not null check (start_date between '2000-01-01' and '2100-01-01'),
  every_months int not null default 1 check (every_months between 1 and 12),
  occurrences int check (occurrences between 1 and 600),  -- null means no end; set for installments
  posted int not null default 0,  -- how many occurrences are already in transactions
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, category_id, kind) references public.categories (household_id, id, kind),
  foreign key (household_id, paid_by) references public.members (household_id, user_id) on delete set null (paid_by)
);
create index on public.recurring (household_id, category_id, kind);
create index on public.recurring (household_id, paid_by);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  kind public.flow not null,
  amount numeric(12,2) not null check (amount > 0),
  category_id uuid not null,
  date date not null check (date between '2000-01-01' and '2100-01-01'),
  note text not null default '' check (char_length(note) <= 200),
  paid_by uuid,
  method public.pay_method not null default 'credit_card',
  planned boolean not null default false,  -- true: a future item that has not happened yet
  recurring_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (household_id, category_id, kind) references public.categories (household_id, id, kind),
  foreign key (household_id, paid_by) references public.members (household_id, user_id) on delete set null (paid_by),
  foreign key (household_id, recurring_id) references public.recurring (household_id, id) on delete set null (recurring_id)
);
create index on public.transactions (household_id, date desc, id);
create index on public.transactions (household_id, category_id, kind);
create index on public.transactions (household_id, paid_by);
create index on public.transactions (household_id, recurring_id);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  icon text not null default '🎯' check (char_length(icon) <= 16),
  target numeric(12,2) not null check (target > 0),
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id)
);

create table public.goal_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  goal_id uuid not null,
  amount numeric(12,2) not null check (amount <> 0),  -- positive counts as an expense, negative as income
  date date not null,
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  foreign key (household_id, goal_id) references public.goals (household_id, id) on delete cascade,
  foreign key (household_id, created_by) references public.members (household_id, user_id) on delete set null (created_by)
);
create index on public.goal_entries (household_id, goal_id);
create index on public.goal_entries (household_id, created_by);

-- Access ---------------------------------------------------------------------

create function private.my_household() returns uuid
language sql stable security definer set search_path = ''
as $$ select household_id from public.members where user_id = (select auth.uid()) $$;
revoke all on function private.my_household() from public, anon;
grant execute on function private.my_household() to authenticated;

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;

revoke all on public.households, public.members, public.invites, public.categories, public.recurring,
  public.transactions, public.goals, public.goal_entries from anon, authenticated;

grant select on public.households, public.members to authenticated;
grant update (name, currency, monthly_savings_target) on public.households to authenticated;
grant update (display_name) on public.members to authenticated;
grant select, delete on public.invites to authenticated;

create policy "read own household" on public.households for select to authenticated
  using (id = (select private.my_household()));
create policy "edit own household" on public.households for update to authenticated
  using (id = (select private.my_household())) with check (id = (select private.my_household()));
create policy "read household members" on public.members for select to authenticated
  using (household_id = (select private.my_household()));
create policy "rename self" on public.members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "read own invites" on public.invites for select to authenticated
  using (household_id = (select private.my_household()));
create policy "cancel own invites" on public.invites for delete to authenticated
  using (household_id = (select private.my_household()));

do $$
declare t text;
begin
  foreach t in array array['categories', 'recurring', 'transactions', 'goals', 'goal_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "household only" on public.%I for all to authenticated
      using (household_id = (select private.my_household()))
      with check (household_id = (select private.my_household()))', t);
    -- The app never sends household_id; it always comes from who is signed in.
    execute format('alter table public.%I alter column household_id set default private.my_household()', t);
  end loop;
end $$;

-- "posted" is the server's own counter.
revoke insert, update on public.recurring from authenticated;
grant insert (kind, name, amount, category_id, paid_by, method, start_date, every_months, occurrences, active),
  update (kind, name, amount, category_id, paid_by, method, occurrences, active)
  on public.recurring to authenticated;

-- Live updates ---------------------------------------------------------------
-- Each change sends only the table's name to the household's private channel.
-- The other person's app then reloads that table under its own access rules.

create function private.touch() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := clock_timestamp(); return new; end $$;

create function private.announce() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare h uuid;
begin
  if tg_table_name = 'households' then
    h := new.id;
  elsif tg_op = 'DELETE' then
    h := old.household_id;
  else
    h := new.household_id;
  end if;
  perform realtime.send(jsonb_build_object('table', tg_table_name), 'changed', 'household:' || h, true);
  return null;
end $$;
revoke all on function private.announce() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['households', 'members', 'categories', 'recurring', 'transactions', 'goals', 'goal_entries'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch()', t);
    execute format('create trigger announce after insert or update%s on public.%I for each row execute function private.announce()',
      case when t = 'households' then '' else ' or delete' end, t);
  end loop;
end $$;

create policy "listen to own household" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and realtime.topic() = 'household:' || (select private.my_household()));

-- Actions --------------------------------------------------------------------

create function public.create_household(p_name text, p_display_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'already_in_household'; end if;
  insert into public.households (name) values (trim(p_name)) returning id into h;
  insert into public.members (user_id, household_id, display_name) values (auth.uid(), h, trim(p_display_name));
  insert into public.categories (household_id, kind, key, icon, sort)
  select h, k::public.flow, key, icon, row_number() over () from (values
    ('expense', 'housing', '🏠'), ('expense', 'bills', '💡'), ('expense', 'groceries', '🛒'),
    ('expense', 'eating_out', '🍽️'), ('expense', 'transport', '🚗'), ('expense', 'health', '💊'),
    ('expense', 'kids', '🧸'), ('expense', 'insurance', '☂️'), ('expense', 'communication', '📱'),
    ('expense', 'subscriptions', '📺'), ('expense', 'clothing', '👕'), ('expense', 'fun', '🎬'),
    ('expense', 'travel', '✈️'), ('expense', 'gifts', '🎁'), ('expense', 'personal', '💇'),
    ('expense', 'other_expense', '📦'),
    ('income', 'salary', '💼'), ('income', 'bonus', '✨'), ('income', 'benefits', '🏛️'),
    ('income', 'other_income', '🪙')
  ) as v (k, key, icon);
  return h;
end $$;

create function public.create_invite() returns text
language plpgsql security definer set search_path = ''
as $$
declare h uuid := private.my_household(); c text;
begin
  if h is null then raise exception 'no_household'; end if;
  delete from public.invites where household_id = h;
  -- 80 random bits, so codes can't be guessed.
  c := upper(encode(extensions.gen_random_bytes(10), 'hex'));
  insert into public.invites (code, household_id) values (c, h);
  return c;
end $$;

create function public.join_household(p_code text, p_display_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare h uuid; mine uuid := private.my_household();
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select household_id into h from public.invites
    where code = upper(regexp_replace(p_code, '[^0-9A-Za-z]', '', 'g')) and expires_at > now() for update;
  if h is null then raise exception 'bad_code'; end if;
  if mine = h then raise exception 'already_in_household'; end if;
  if mine is not null then
    -- Someone who opened an empty household by mistake can still join. One with data can't be left by accident.
    if (select count(*) from public.members where household_id = mine) > 1
      or exists (select 1 from public.transactions where household_id = mine)
      or exists (select 1 from public.recurring where household_id = mine)
      or exists (select 1 from public.goals where household_id = mine)
    then raise exception 'household_not_empty'; end if;
    delete from public.households where id = mine;
  end if;
  insert into public.members (user_id, household_id, display_name) values (auth.uid(), h, trim(p_display_name));
  delete from public.invites where household_id = h;
  return h;
end $$;

-- Date of the nth occurrence (0-based). Adding months to the original date keeps
-- "the 31st" on the last day of shorter months without drifting.
create function private.occurrence(p_start date, p_every int, n int) returns date
language sql immutable set search_path = ''
as $$ select (p_start + make_interval(months => p_every * n))::date $$;

-- Turns recurring items whose day has come into transactions. Safe to call from
-- both phones at once: the row lock and the counter mean each one posts once.
create function public.post_due_recurring(p_today date) returns int
language plpgsql security definer set search_path = ''
as $$
declare
  h uuid := private.my_household();
  r public.recurring;
  d date;
  added int := 0;
  -- The phone knows its local date; accept it only within a day of the server's.
  today date := least(greatest(p_today, current_date - 1), current_date + 1);
begin
  if h is null then return 0; end if;
  for r in select * from public.recurring where household_id = h and active order by id for update loop
    loop
      exit when r.occurrences is not null and r.posted >= r.occurrences;
      d := private.occurrence(r.start_date, r.every_months, r.posted);
      exit when d > today;
      insert into public.transactions (household_id, kind, amount, category_id, date, note, paid_by, method, recurring_id)
        values (h, r.kind, r.amount, r.category_id, d, r.name, r.paid_by, r.method, r.id);
      r.posted := r.posted + 1;
      added := added + 1;
    end loop;
    update public.recurring set posted = r.posted where id = r.id and posted <> r.posted;
  end loop;
  return added;
end $$;

revoke all on function public.create_household(text, text), public.create_invite(),
  public.join_household(text, text), public.post_due_recurring(date) from public, anon;
grant execute on function public.create_household(text, text), public.create_invite(),
  public.join_household(text, text), public.post_due_recurring(date) to authenticated;
