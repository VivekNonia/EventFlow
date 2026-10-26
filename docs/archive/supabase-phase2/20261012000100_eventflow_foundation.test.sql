-- EVENTFLOW Phase 2 disposable security/integrity checks.
-- Run with the local Supabase database only; this transaction always rolls back.
-- The script intentionally uses no pgTAP dependency.

\set ON_ERROR_STOP on

begin;

create or replace function pg_temp.assert_true(p_value boolean, p_message text)
returns void
language plpgsql
as $$
begin
  if coalesce(p_value, false) is not true then
    raise exception 'EVENTFLOW assertion failed: %', p_message;
  end if;
end;
$$;

create or replace function pg_temp.expect_denied(p_sql text)
returns void
language plpgsql
as $$
begin
  begin
    execute p_sql;
  exception when insufficient_privilege then
    return;
  end;
  raise exception 'EVENTFLOW expected permission/RLS denial: %', p_sql;
end;
$$;

create or replace function pg_temp.expect_zero(p_sql text)
returns void
language plpgsql
as $$
declare
  v_count integer;
begin
  execute p_sql;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'EVENTFLOW expected zero affected rows (got %): %', v_count, p_sql;
  end if;
end;
$$;

create or replace function pg_temp.expect_one(p_sql text)
returns void
language plpgsql
as $$
declare
  v_count integer;
begin
  execute p_sql;
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'EVENTFLOW expected one affected row (got %): %', v_count, p_sql;
  end if;
end;
$$;

create or replace function pg_temp.expect_sqlstate(p_sql text, p_state text)
returns void
language plpgsql
as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlstate = p_state then
      return;
    end if;
    raise exception 'EVENTFLOW expected SQLSTATE %, got % for %', p_state, sqlstate, p_sql;
  end;
  raise exception 'EVENTFLOW expected SQLSTATE %: %', p_state, p_sql;
end;
$$;

-- Three auth fixtures exercise owner, attendee, and a profile whose auth
-- deletion must remain safe even after audit rows exist.
insert into auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'eventflow-owner@example.test', '', '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'eventflow-attendee@example.test', '', '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'eventflow-lifecycle@example.test', '', '{}'::jsonb, '{}'::jsonb);

select pg_temp.assert_true(
  (select timezone from public.profiles where id = '00000000-0000-0000-0000-000000000001') = 'Asia/Kolkata',
  'auth trigger provisions a default profile'
);
select pg_temp.assert_true(
  (select notification_preferences from public.user_preferences where user_id = '00000000-0000-0000-0000-000000000001') = '{}'::jsonb,
  'auth trigger provisions default preferences'
);

-- Seed rows as the disposable database owner so tests can exercise read RLS
-- independently from the intentionally disabled browser registration writes.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
insert into public.events (
  id, organizer_id, title, slug, event_type, start_at, end_at, venue_name, meeting_url,
  capacity, registration_opens_at, registration_closes_at, registration_fee,
  currency, visibility, status
)
values (
  '10000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000001',
  'Public online event', 'public-online-event', 'online',
  '2030-01-02 10:00:00+00', '2030-01-02 11:00:00+00', null, 'https://example.test/meeting',
  10, '2029-12-01 00:00:00+00', '2030-01-02 09:00:00+00', 0, 'INR', 'public', 'published'
), (
  '10000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000001',
  'Private in-person event', 'private-in-person-event', 'in_person',
  '2030-02-02 10:00:00+00', '2030-02-02 11:00:00+00', 'Room 1', null,
  10, null, null, 25, 'INR', 'private', 'draft'
), (
  '10000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000001',
  'Disposable draft event', 'disposable-draft-event', 'in_person',
  '2030-03-02 10:00:00+00', '2030-03-02 11:00:00+00', 'Room 2', null,
  10, null, null, 0, 'INR', 'private', 'draft'
);

insert into public.registrations (id, event_id, attendee_id, status)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'registered'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'registered');

insert into public.attendance (id, registration_id, marked_present)
values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', true);

-- All six relations have RLS, and browser registration mutations/RPC are absent.
select pg_temp.assert_true(
  (select count(*) = 6 from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relname in ('profiles', 'events', 'registrations', 'attendance', 'activity_logs', 'user_preferences')
     and c.relrowsecurity),
  'RLS is enabled on all six Phase 2 tables'
);
select pg_temp.assert_true(
  to_regprocedure('public.register_for_event(uuid)') is null,
  'Phase 3 registration RPC is absent'
);
select pg_temp.assert_true(
  not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'registrations'
      and cmd in ('INSERT', 'UPDATE', 'DELETE')
  ),
  'registrations have no browser mutation policies'
);
select pg_temp.assert_true(
  not has_table_privilege('authenticated', 'public.registrations', 'INSERT')
  and not has_table_privilege('authenticated', 'public.registrations', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.registrations', 'DELETE')
  and not has_function_privilege('authenticated', 'public.write_activity_log()', 'EXECUTE'),
  'registration and audit browser mutation privileges are absent'
);

-- Owner sees owned private/draft rows; attendee sees only public event and own
-- registrations; anon sees only published/public events.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select pg_temp.assert_true(
  (select count(*) = 3 from public.events),
  'organizer can read all of their events'
);
select pg_temp.assert_true(
  (select count(*) = 2 from public.registrations),
  'organizer can read registrations for their events'
);
select pg_temp.assert_true(
  (select count(*) >= 1 from public.activity_logs where event_id = '10000000-0000-0000-0000-000000000001'),
  'organizer can read audit rows for their event'
);
select pg_temp.assert_true(
  (select bool_and(not (metadata ? 'title') and metadata ? 'entity_id')
   from public.activity_logs where action_type = 'events.insert'),
  'event audit metadata is whitelisted rather than a row snapshot'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select pg_temp.assert_true(
  (select count(*) = 1 from public.events),
  'attendee sees only published/public events'
);
select pg_temp.assert_true(
  (select count(*) = 2 from public.registrations),
  'attendee sees only their registrations'
);
select pg_temp.assert_true(
  (select count(*) = 1 from public.attendance),
  'attendee can read their own attendance only'
);
select pg_temp.assert_true(
  (select count(*) = 0 from public.activity_logs where event_id = '10000000-0000-0000-0000-000000000001'),
  'non-owner cannot read another event audit trail'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select pg_temp.assert_true((select count(*) = 0 from public.profiles), 'cross-user profile reads are denied');
select pg_temp.assert_true((select count(*) = 0 from public.user_preferences), 'cross-user preference reads are denied');
select pg_temp.assert_true((select count(*) = 0 from public.registrations), 'cross-user registration reads are denied');
select pg_temp.assert_true((select count(*) = 0 from public.attendance), 'cross-user attendance reads are denied');
reset role;

set local role anon;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000000', true);
select pg_temp.assert_true(
  (select count(*) = 1 from public.events),
  'anonymous access is limited to published/public events'
);
reset role;

-- RLS/column privileges stop profile, preference, registration, and audit
-- spoofing, including attempts to edit identity or trusted timestamps.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select pg_temp.expect_denied('insert into public.profiles (id) values (''00000000-0000-0000-0000-000000000001'')');
select pg_temp.expect_denied('insert into public.user_preferences (user_id) values (''00000000-0000-0000-0000-000000000001'')');
select pg_temp.expect_denied('insert into public.registrations (event_id, attendee_id) values (''10000000-0000-0000-0000-000000000001'', ''00000000-0000-0000-0000-000000000001'')');
select pg_temp.expect_denied('update public.registrations set status = ''cancelled'' where id = ''20000000-0000-0000-0000-000000000001''');
select pg_temp.expect_denied('delete from public.registrations where id = ''20000000-0000-0000-0000-000000000001''');
select pg_temp.expect_denied('insert into public.activity_logs (action_type) values (''spoofed'')');
select pg_temp.expect_denied('update public.activity_logs set action_type = ''spoofed'' where id = ''00000000-0000-0000-0000-000000000001''');
select pg_temp.expect_denied('update public.profiles set id = ''00000000-0000-0000-0000-000000000002'' where id = ''00000000-0000-0000-0000-000000000001''');
select pg_temp.expect_denied('update public.profiles set updated_at = now() where id = ''00000000-0000-0000-0000-000000000001''');
select pg_temp.expect_denied('update public.events set organizer_id = ''00000000-0000-0000-0000-000000000002'' where id = ''10000000-0000-0000-0000-000000000001''');
select pg_temp.expect_denied('update public.events set updated_at = now() where id = ''10000000-0000-0000-0000-000000000001''');
select pg_temp.expect_denied('update public.user_preferences set user_id = ''00000000-0000-0000-0000-000000000002'' where user_id = ''00000000-0000-0000-0000-000000000001''');
select pg_temp.expect_denied('update public.attendance set marked_at = now() where id = ''30000000-0000-0000-0000-000000000001''');
reset role;

-- Attendance is an organizer-only mutation; trigger-owned fields cannot be
-- spoofed and attendee self-check-in is denied.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select pg_temp.expect_denied('insert into public.attendance (registration_id, marked_present) values (''20000000-0000-0000-0000-000000000002'', true)');
select pg_temp.expect_zero('update public.attendance set marked_present = false where registration_id = ''20000000-0000-0000-0000-000000000001''');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
insert into public.attendance (registration_id, marked_present)
values ('20000000-0000-0000-0000-000000000002', false);
update public.attendance set marked_present = true
where registration_id = '20000000-0000-0000-0000-000000000002';
select pg_temp.assert_true(
  (select marked_by = '00000000-0000-0000-0000-000000000001' and marked_at is not null
   from public.attendance where registration_id = '20000000-0000-0000-0000-000000000002'),
  'attendance actor and timestamp are derived by the trusted trigger'
);
reset role;

-- Owner deletion is restricted to unregistered drafts; event FKs remain
-- restrictive, and historical audit rows survive event deletion.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select pg_temp.expect_zero('delete from public.events where id = ''10000000-0000-0000-0000-000000000001''');
select pg_temp.expect_zero('delete from public.events where id = ''10000000-0000-0000-0000-000000000002''');
select pg_temp.expect_one('delete from public.events where id = ''10000000-0000-0000-0000-000000000003''');
select pg_temp.assert_true(
  (select count(*) >= 1 from public.activity_logs where action_type = 'events.delete' and event_id is null),
  'event deletion preserves a historical audit row'
);
reset role;

-- Constraint coverage: event lifecycle, capacity/fee, registration windows,
-- preferences JSON shape, and permanent registration uniqueness.
select pg_temp.expect_sqlstate($sql$
  insert into public.events (organizer_id, title, event_type, start_at, end_at, meeting_url, capacity)
  values ('00000000-0000-0000-0000-000000000001', 'bad capacity', 'online', '2030-04-01 10:00+00', '2030-04-01 11:00+00', 'https://example.test', 0)
$sql$, '23514');
select pg_temp.expect_sqlstate($sql$
  insert into public.events (organizer_id, title, event_type, start_at, end_at, meeting_url, capacity, registration_fee)
  values ('00000000-0000-0000-0000-000000000001', 'bad fee', 'online', '2030-04-01 10:00+00', '2030-04-01 11:00+00', 'https://example.test', 1, -1)
$sql$, '23514');
select pg_temp.expect_sqlstate($sql$
  insert into public.events (organizer_id, title, event_type, start_at, end_at, meeting_url, capacity)
  values ('00000000-0000-0000-0000-000000000001', 'bad range', 'online', '2030-04-01 11:00+00', '2030-04-01 10:00+00', 'https://example.test', 1)
$sql$, '23514');
select pg_temp.expect_sqlstate($sql$
  insert into public.events (organizer_id, title, event_type, start_at, end_at, meeting_url, capacity, registration_opens_at, registration_closes_at)
  values ('00000000-0000-0000-0000-000000000001', 'bad window', 'online', '2030-04-01 10:00+00', '2030-04-01 11:00+00', 'https://example.test', 1, '2030-04-01 09:00+00', '2030-04-01 08:00+00')
$sql$, '23514');
select pg_temp.expect_sqlstate($sql$
  update public.user_preferences
  set notification_preferences = '{"registration_activity":"yes"}'::jsonb
  where user_id = '00000000-0000-0000-0000-000000000001'
$sql$, '23514');
select pg_temp.expect_sqlstate($sql$
  update public.profiles
  set timezone = '   '
  where id = '00000000-0000-0000-0000-000000000001'
$sql$, '23514');
select pg_temp.expect_sqlstate($sql$
  insert into public.registrations (event_id, attendee_id)
  values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002')
$sql$, '23505');

-- ensure_my_profile() is authenticated, argument-free, idempotent, and does
-- not overwrite a user's existing profile edits.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
update public.profiles set full_name = 'Attendee preserved name' where id = auth.uid();
select pg_temp.assert_true(
  (select full_name = 'Attendee preserved name' from public.ensure_my_profile()),
  'ensure_my_profile returns and preserves the own profile'
);
select pg_temp.assert_true(
  (select count(*) = 1 from public.user_preferences where user_id = auth.uid()),
  'ensure_my_profile is idempotent and keeps default preferences'
);
reset role;

-- Deleting an auth user cascades its profile/preferences without failing on
-- audit actor FKs; the generated historical rows remain queryable to owner of
-- the database even though the actor profile has gone.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
delete from auth.users where id = '00000000-0000-0000-0000-000000000003';
select pg_temp.assert_true(
  not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-000000000003'),
  'auth deletion cascades the profile'
);
select pg_temp.assert_true(
  exists (select 1 from public.activity_logs where action_type = 'profiles.delete' and actor_id is null),
  'profile deletion audit survives without a dangling actor FK'
);

rollback;
