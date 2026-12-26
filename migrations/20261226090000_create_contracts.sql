-- PostmarkGap: one row per contract, owned by the signed-in user.
--
-- Row level security (auth.uid() = owner_id) is what keeps every board private: the data API is
-- reachable from any browser with the publishable key, so the policies below do the access control.
--
-- The primary key is (owner_id, id), NOT id alone. Client ids are not globally unique — two
-- accounts can legitimately hold the same id (for example the same example-board card copied
-- into both). With id alone, the second account's upsert collides with the first account's row
-- and Postgres refuses it with 42501 / 409 WRITE_CONFLICT. The browser upserts with
-- onConflict: 'owner_id,id' (src/lib/cloud.ts).

create table public.contracts (
  owner_id           text        not null default auth.uid()
                       references auth."user"(id) on delete cascade,
  id                 text        not null check (char_length(id) between 1 and 80),
  name               text        not null check (char_length(name) between 1 and 120),
  provider           text,
  category           text        not null
                       check (category in ('fitness', 'subscription', 'insurance', 'lease', 'membership', 'warranty', 'other')),
  amount             numeric(12, 2) not null default 0 check (amount >= 0),
  currency           text        not null default 'USD' check (char_length(currency) = 3),
  cycle              text        not null
                       check (cycle in ('weekly', 'monthly', 'quarterly', 'semiannual', 'annual')),
  start_date         date        not null,
  first_renewal_date date        not null,
  notice_period_days integer     not null default 30 check (notice_period_days between 0 and 730),
  notice_method      text        not null
                       check (notice_method in ('online', 'email', 'phone', 'in-person', 'mail', 'certified')),
  channel            text        not null default 'online'
                       check (channel in ('online', 'phone', 'mail', 'in-person', 'at-home')),
  jurisdiction       text        not null default 'US'
                       check (jurisdiction in ('US', 'US-CA', 'US-NY', 'US-FL', 'US-IL', 'EU', 'UK', 'KR', 'OTHER')),
  auto_renew         boolean     not null default true,
  is_trial           boolean     not null default false,
  cancel_url         text        check (cancel_url is null or cancel_url ~* '^https?://'),
  account_ref        text,
  provider_address   text,
  notes              text,
  status             text        not null default 'active' check (status in ('active', 'cancelled')),
  cancelled_on       date,
  checklist          jsonb       not null default '[]'::jsonb,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  primary key (owner_id, id)
);

create index contracts_owner_idx on public.contracts (owner_id);

alter table public.contracts enable row level security;
revoke all on public.contracts from public, anon;

create policy contracts_select_own on public.contracts for select
  to authenticated using ((select auth.uid()) = owner_id);

create policy contracts_insert_own on public.contracts for insert
  to authenticated with check ((select auth.uid()) = owner_id);

create policy contracts_update_own on public.contracts for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy contracts_delete_own on public.contracts for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.contracts to authenticated;

-- An older write never overwrites a newer row, whichever device sends it.
create function public.contracts_keep_newest() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if new.updated_at < old.updated_at then
    return null;
  end if;
  return new;
end $$;

create trigger contracts_keep_newest before update on public.contracts
  for each row execute function public.contracts_keep_newest();

-- Read-only probe for the scheduled keep-alive workflow (.github/workflows/keepalive.yml).
-- Returns no data; an anon caller only learns that the backend is awake.
create function public.ping() returns integer
  language sql stable set search_path = '' as $$ select 1 $$;

grant execute on function public.ping() to anon;
