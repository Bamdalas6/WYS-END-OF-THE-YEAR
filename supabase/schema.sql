-- =====================================================================
-- Event Gift Lottery — Supabase schema
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- It is safe to run again (idempotent).
-- =====================================================================

-- Participant ticket numbers (assigned offline at the event).
create table if not exists public.participants (
  ticket      integer primary key check (ticket > 0),
  created_at  timestamptz not null default now()
);

-- Draw history. UNIQUE(ticket) makes a duplicate winner impossible at the
-- database level; UNIQUE(draw_order) keeps the order gap-free and unique.
create table if not exists public.draws (
  id          bigint generated always as identity primary key,
  draw_order  integer not null unique check (draw_order > 0),
  ticket      integer not null unique references public.participants (ticket) on delete cascade,
  created_at  timestamptz not null default now()
);

-- Single-row settings table (event name + logo).
create table if not exists public.settings (
  id          integer primary key default 1 check (id = 1),
  event_name  text not null default 'Gift Lottery' check (char_length(event_name) between 1 and 80),
  logo_data   text,
  updated_at  timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Lock everything down. The app only talks to the database from the
-- server with the service-role key; the public anon key gets nothing.
-- ---------------------------------------------------------------------
alter table public.participants enable row level security;
alter table public.draws        enable row level security;
alter table public.settings     enable row level security;
revoke all on public.participants, public.draws, public.settings from anon, authenticated;

-- ---------------------------------------------------------------------
-- Read the whole lottery state in one call (arrays avoid row limits).
-- ---------------------------------------------------------------------
create or replace function public.get_state()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'participants', coalesce((select json_agg(p.ticket order by p.ticket) from participants p), '[]'::json),
    'draws', coalesce((
      select json_agg(json_build_object(
               'drawOrder', d.draw_order,
               'ticket',    d.ticket,
               'createdAt', d.created_at
             ) order by d.draw_order)
      from draws d), '[]'::json),
    'eventName',   (select s.event_name from settings s where s.id = 1),
    'logoVersion', (select case when s.logo_data is null then null
                                else floor(extract(epoch from s.updated_at) * 1000)::bigint end
                    from settings s where s.id = 1),
    'serverTime',  now()
  );
$$;

-- ---------------------------------------------------------------------
-- Tickets that have not won yet.
-- ---------------------------------------------------------------------
create or replace function public.eligible_tickets()
returns integer[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(p.ticket order by p.ticket), '{}'::integer[])
  from participants p
  where not exists (select 1 from draws d where d.ticket = p.ticket);
$$;

-- ---------------------------------------------------------------------
-- Register a range of ticket numbers. Duplicates are skipped.
-- ---------------------------------------------------------------------
create or replace function public.add_ticket_range(p_start integer, p_end integer)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_requested integer;
  v_added     integer;
  v_total     integer;
begin
  if p_start is null or p_end is null or p_start < 1 or p_end < p_start then
    raise exception 'INVALID_RANGE';
  end if;
  if p_end > 1000000 then
    raise exception 'NUMBER_TOO_LARGE';
  end if;
  v_requested := p_end - p_start + 1;
  if v_requested > 10000 then
    raise exception 'RANGE_TOO_LARGE';
  end if;

  perform pg_advisory_xact_lock(hashtext('event_gift_lottery'));

  insert into participants (ticket)
  select g from generate_series(p_start, p_end) as g
  on conflict (ticket) do nothing;
  get diagnostics v_added = row_count;

  select count(*) into v_total from participants;
  if v_total > 10000 then
    raise exception 'TOO_MANY_PARTICIPANTS';  -- rolls the insert back
  end if;

  return json_build_object('added', v_added, 'skipped', v_requested - v_added, 'total', v_total);
end;
$$;

-- ---------------------------------------------------------------------
-- Record a winner atomically.
--  * An advisory lock serialises concurrent draws.
--  * p_expected_count must equal the current number of winners, so a
--    double-click, a second tab or a second device can never produce an
--    extra, unintended draw.
--  * The UNIQUE constraint on draws.ticket is the final guarantee that a
--    ticket can only ever win once.
-- ---------------------------------------------------------------------
create or replace function public.record_winner(p_ticket integer, p_expected_count integer)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_row   draws%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext('event_gift_lottery'));

  select count(*) into v_count from draws;
  if v_count <> p_expected_count then
    raise exception 'STALE_DRAW';
  end if;
  if not exists (select 1 from participants p where p.ticket = p_ticket) then
    raise exception 'NOT_PARTICIPANT';
  end if;
  if exists (select 1 from draws d where d.ticket = p_ticket) then
    raise exception 'ALREADY_WON';
  end if;

  insert into draws (draw_order, ticket)
  values (v_count + 1, p_ticket)
  returning * into v_row;

  return json_build_object('drawOrder', v_row.draw_order, 'ticket', v_row.ticket, 'createdAt', v_row.created_at);
end;
$$;

-- ---------------------------------------------------------------------
-- Reset: clear the draw history, and optionally all participants.
-- ---------------------------------------------------------------------
create or replace function public.reset_lottery(p_clear_participants boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('event_gift_lottery'));
  delete from draws where true;
  if p_clear_participants then
    delete from participants where true;
  end if;
end;
$$;

-- Only the server (service_role) may call these functions.
revoke all on function public.get_state()                       from public, anon, authenticated;
revoke all on function public.eligible_tickets()                from public, anon, authenticated;
revoke all on function public.add_ticket_range(integer, integer) from public, anon, authenticated;
revoke all on function public.record_winner(integer, integer)    from public, anon, authenticated;
revoke all on function public.reset_lottery(boolean)            from public, anon, authenticated;

grant execute on function public.get_state()                       to service_role;
grant execute on function public.eligible_tickets()                to service_role;
grant execute on function public.add_ticket_range(integer, integer) to service_role;
grant execute on function public.record_winner(integer, integer)    to service_role;
grant execute on function public.reset_lottery(boolean)            to service_role;
grant select, insert, update, delete on public.participants, public.draws, public.settings to service_role;
