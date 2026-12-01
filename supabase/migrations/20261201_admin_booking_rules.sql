-- Shared transaction lock: public booking creation and administrator restoration
-- must use this same function. No reservation is deleted by this migration.
begin;
create or replace function public.soulor_booking_date(p_value text)
returns date language plpgsql stable set search_path = public, pg_temp as $$
begin
  if p_value ~ '^\d{4}-\d{2}-\d{2}$' then return p_value::date; end if;
  if p_value ~ '^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:\d{2})$' then
    return (p_value::timestamptz at time zone 'Europe/Paris')::date;
  end if;
  raise exception 'Invalid reservation date';
end; $$;

create or replace function public.soulor_write_reservation(p_kind text, p_key text, p_expected jsonb, p_booking jsonb)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare current_value jsonb; existing boolean; blocked boolean; first_day date; last_day date; prefix text; rules jsonb; allowed_hours jsonb; daily_limit integer; booked integer;
begin
  if p_kind is null or p_key is null or p_booking is null or p_kind not in ('gite','wellness') or jsonb_typeof(p_booking) <> 'object' or length(p_key)>220 then
    return jsonb_build_object('success',false,'code','invalid');
  end if;
  if p_kind='gite' and p_key !~ '^booking:(soum|tech|suyen|estaing):[A-Za-z0-9_.:-]+$'
     or p_kind='wellness' and p_key !~ '^booking:[A-Za-z0-9_.:-]+$' then
    return jsonb_build_object('success',false,'code','invalid');
  end if;
  select value->'content'->'bookingRules' into rules from public.kv_store_66cb1054 where key='cms:published';
  allowed_hours := coalesce(rules->'wellnessHours','[12,13,14,15,16,17,18,19,20,21,22,23,0,1]'::jsonb);
  daily_limit := coalesce((rules->>'wellnessDailyHours')::integer,2);
  perform pg_advisory_xact_lock(hashtextextended('soulor:reservation:'||p_kind,0));
  if p_kind='gite' then
    select value into current_value from public.kv_store_497309b8 where key=p_key for update;
  else
    select value into current_value from public.kv_store_2b20b999 where key=p_key for update;
  end if;
  existing := found;
  if p_expected is null and existing then return jsonb_build_object('success',false,'code','exists'); end if;
  if p_expected is not null and (not existing or current_value <> p_expected) then
    return jsonb_build_object('success',false,'code','stale');
  end if;
  if coalesce(p_booking->>'status','accepted') not in ('pending','accepted','cancelled','rejected') then
    return jsonb_build_object('success',false,'code','invalid');
  end if;
  if coalesce(p_booking->>'status','accepted') in ('pending','accepted') then
    if p_booking->>'archivedAt' is not null then return jsonb_build_object('success',false,'code','invalid'); end if;
    if p_kind='gite' then
      first_day := public.soulor_booking_date(p_booking->>'startDate');
      last_day := public.soulor_booking_date(p_booking->>'endDate');
      if first_day is null or last_day is null or last_day<=first_day then return jsonb_build_object('success',false,'code','invalid'); end if;
      prefix := 'booking:'||split_part(p_key,':',2)||':%';
      select exists(select 1 from public.kv_store_497309b8 r where r.key like prefix and r.key<>p_key
        and coalesce(r.value->>'status','pending') not in ('cancelled','rejected')
        and public.soulor_booking_date(r.value->>'startDate')<last_day
        and public.soulor_booking_date(r.value->>'endDate')>first_day) into blocked;
    else
      first_day := public.soulor_booking_date(p_booking->>'date');
      if first_day is null or p_booking->>'hour' is null or (p_booking->>'hour') !~ '^(?:[0-9]|1[0-9]|2[0-3])$' or not allowed_hours @> jsonb_build_array((p_booking->>'hour')::integer) then
        return jsonb_build_object('success',false,'code','invalid');
      end if;
      select exists(select 1 from public.kv_store_2b20b999 r where r.key like 'booking:%' and r.key<>p_key
        and coalesce(r.value->>'status','accepted') not in ('cancelled','rejected')
        and r.value->>'date'=p_booking->>'date' and (r.value->>'hour')::integer=(p_booking->>'hour')::integer) into blocked;
      if not blocked and coalesce((p_booking->>'manualBlock')::boolean,false)=false and p_booking->>'gite' in ('soum','tech','suyen','estaing') then
        select count(*) into booked from public.kv_store_2b20b999 r
        where r.key like 'booking:%' and r.key<>p_key and r.value->>'date'=p_booking->>'date'
          and r.value->>'gite'=p_booking->>'gite'
          and coalesce(r.value->>'status','accepted') not in ('cancelled','rejected')
          and coalesce((r.value->>'manualBlock')::boolean,false)=false;
        if booked >= daily_limit then return jsonb_build_object('success',false,'code','daily_limit'); end if;
      end if;
    end if;
    if blocked then return jsonb_build_object('success',false,'code','conflict'); end if;
  end if;
  if p_kind='gite' then
    insert into public.kv_store_497309b8(key,value) values(p_key,p_booking) on conflict(key) do update set value=excluded.value;
  else
    insert into public.kv_store_2b20b999(key,value) values(p_key,p_booking) on conflict(key) do update set value=excluded.value;
  end if;
  return jsonb_build_object('success',true);
end; $$;
revoke all on function public.soulor_booking_date(text) from public, anon, authenticated;
revoke all on function public.soulor_write_reservation(text,text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.soulor_booking_date(text) to service_role;
grant execute on function public.soulor_write_reservation(text,text,jsonb,jsonb) to service_role;

create or replace function public.soulor_create_wellness_group(p_bookings jsonb)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  booking jsonb;
  result jsonb;
  requested_date text;
  requested_gite text;
  already_booked integer;
  rules jsonb;
  daily_limit integer;
begin
  if p_bookings is null or jsonb_typeof(p_bookings) <> 'array'
     or jsonb_array_length(p_bookings) not between 1 and 24 then
    return jsonb_build_object('success', false, 'code', 'invalid');
  end if;

  requested_date := p_bookings->0->>'date';
  requested_gite := p_bookings->0->>'gite';
  if requested_gite is null or requested_gite not in ('soum','tech','suyen','estaing')
     or requested_date is null
     or exists (
       select 1 from jsonb_array_elements(p_bookings) b
       where b->>'date' is distinct from requested_date
          or b->>'gite' is distinct from requested_gite
     ) then
    return jsonb_build_object('success', false, 'code', 'invalid');
  end if;

  select value->'content'->'bookingRules' into rules from public.kv_store_66cb1054 where key='cms:published';
  daily_limit := coalesce((rules->>'wellnessDailyHours')::integer,2);
  if jsonb_array_length(p_bookings) > daily_limit then return jsonb_build_object('success',false,'code','daily_limit'); end if;

  -- Same transaction lock as slot creation and administrator restoration.
  perform pg_advisory_xact_lock(hashtextextended('soulor:reservation:wellness', 0));
  select count(*) into already_booked
  from public.kv_store_2b20b999 r
  where r.key like 'booking:%'
    and r.value->>'date' = requested_date
    and r.value->>'gite' = requested_gite
    and coalesce(r.value->>'status', 'accepted') not in ('cancelled','rejected')
    and coalesce((r.value->>'manualBlock')::boolean,false)=false;

  if already_booked + jsonb_array_length(p_bookings) > daily_limit then
    return jsonb_build_object('success', false, 'code', 'daily_limit');
  end if;

  for booking in select * from jsonb_array_elements(p_bookings) loop
    result := public.soulor_write_reservation('wellness', 'booking:'||(booking->>'id'), null, booking);
    if not (result->>'success')::boolean then
      raise exception using message='Slot unavailable', errcode='P0001';
    end if;
  end loop;
  return jsonb_build_object('success', true);
exception when sqlstate 'P0001' then
  -- A rejected slot rolls back every insert made earlier in this invocation.
  return jsonb_build_object('success', false, 'code', 'conflict');
end; $$;
revoke all on function public.soulor_create_wellness_group(jsonb) from public, anon, authenticated;
grant execute on function public.soulor_create_wellness_group(jsonb) to service_role;
commit;
