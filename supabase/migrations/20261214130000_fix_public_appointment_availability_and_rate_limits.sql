create or replace function public.get_public_appointment_slots(p_business_id uuid,p_store_id uuid,p_product_id uuid,p_date date)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare
 v_hours jsonb;v_day jsonb;v_timezone text;v_start time;v_end time;v_slot_minutes integer;v_duration interval;
 v_slot_start timestamp;v_slot_end timestamp;v_start_at timestamptz;v_end_at timestamptz;v_slots jsonb:='[]'::jsonb;v_day_key text;
begin
 if p_business_id is null or p_store_id is null or p_product_id is null or p_date is null then raise exception 'Fecha o negocio inválido'; end if;
 if p_date<(now() at time zone 'America/Managua')::date then return v_slots; end if;
 if not exists(select 1 from public.products p join public.stores s on s.id=p.store_id join public.businesses b on b.id=s.business_id left join public.categories c on c.id=p.category_id
  where p.id=p_product_id and p.store_id=p_store_id and s.business_id=p_business_id and s.is_active=true and s.catalog_enabled=true and s.is_archived=false
   and p.is_active=true and p.is_archived=false and b.status='active' and coalesce(nullif(p.sale_mode,''),nullif(c.sale_mode,''),'stock')='showcase')
 then raise exception 'Este diseño ya no está disponible para agendar'; end if;
 select coalesce(ss.settings->'business_hours','{}'::jsonb) into v_hours from public.store_settings ss where ss.store_id=p_store_id;
 -- Si el horario de tienda no tiene ningún día activo, hereda el horario del negocio.
 if v_hours is null or v_hours='{}'::jsonb or not exists(
  select 1 from jsonb_each(coalesce(v_hours->'days','{}'::jsonb)) d where coalesce((d.value->>'enabled')::boolean,false)=true
 ) then
  select coalesce(bas.business_hours,'{}'::jsonb) into v_hours from public.business_app_settings bas where bas.business_id=p_business_id;
 end if;
 v_timezone:=coalesce(nullif(v_hours->>'timezone',''),'America/Managua');
 v_slot_minutes:=greatest(15,least(1440,coalesce(nullif(v_hours->>'slot_minutes','')::integer,60)));
 v_duration:=make_interval(mins=>v_slot_minutes);v_day_key:=extract(isodow from p_date)::integer::text;
 v_day:=coalesce(v_hours->'days'->v_day_key,'{}'::jsonb);
 if coalesce((v_day->>'enabled')::boolean,false) is not true then return v_slots; end if;
 v_start:=nullif(v_day->>'start','')::time;v_end:=nullif(v_day->>'end','')::time;
 if v_start is null or v_end is null or v_end<=v_start then return v_slots; end if;
 v_slot_start:=p_date+v_start;
 while v_slot_start+v_duration<=p_date+v_end loop
  v_slot_end:=v_slot_start+v_duration;v_start_at:=v_slot_start at time zone v_timezone;v_end_at:=v_slot_end at time zone v_timezone;
  if v_start_at>now() and not exists(select 1 from public.appointment_requests ar where ar.business_id=p_business_id and ar.status<>'cancelled'
   and ar.appointment_start_at is not null and ar.appointment_start_at<v_end_at and ar.appointment_end_at>v_start_at) then
   v_slots:=v_slots||jsonb_build_array(jsonb_build_object('start',to_char(v_slot_start,'HH24:MI'),'end',to_char(v_slot_end,'HH24:MI'),'start_at',v_start_at,'end_at',v_end_at));
  end if;
  v_slot_start:=v_slot_end;
 end loop;
 return v_slots;
end;$function$;

create or replace function public.omnira_consume_public_order_rate_limit(p_action text,p_ip text,p_phone text,p_business_id uuid)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare
 v_action text:=lower(coalesce(p_action,''));v_ip text:=nullif(btrim(coalesce(p_ip,'')),'');v_phone text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
 v_dimension text;v_fingerprint text;v_limit integer;v_window interval;v_count integer;v_retry integer;
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'No autorizado'; end if;
 if p_business_id is null or v_action not in ('track_phone','track_details','create_order','create_appointment','get_appointment_slots') then raise exception 'Solicitud inválida'; end if;
 if length(v_phone)=8 then v_phone:='505'||v_phone; end if;
 if length(v_phone)<10 or length(v_phone)>15 then raise exception 'Teléfono inválido'; end if;
 if v_ip is null or length(v_ip)>100 then v_ip:='unknown'; end if;
 foreach v_dimension in array array['ip','phone','business'] loop
  if v_dimension='ip' and v_ip='unknown' then continue; end if;
  v_fingerprint:=case
   when v_dimension='ip' and v_action in ('create_order','create_appointment') then md5('ip:'||p_business_id::text||':'||v_ip)
   when v_dimension='ip' then md5('ip:'||v_ip)
   when v_dimension='phone' and v_action in ('create_order','create_appointment') then md5('phone:'||p_business_id::text||':'||v_phone)
   when v_dimension='phone' then md5('phone:'||v_phone)
   else md5('business:'||p_business_id::text) end;
  if v_action='create_order' then v_limit:=case v_dimension when 'ip' then 8 when 'phone' then 4 else 100 end;v_window:=interval '10 minutes';
  elsif v_action='create_appointment' then v_limit:=case v_dimension when 'ip' then 12 when 'phone' then 5 else 200 end;v_window:=interval '10 minutes';
  elsif v_action='get_appointment_slots' then v_limit:=case v_dimension when 'ip' then 180 when 'phone' then 90 else 2000 end;v_window:=interval '1 minute';
  elsif v_action='track_phone' then v_limit:=case v_dimension when 'ip' then 30 when 'phone' then 8 else 120 end;v_window:=interval '1 minute';
  else v_limit:=case v_dimension when 'ip' then 40 when 'phone' then 12 else 180 end;v_window:=interval '1 minute';end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_action||':'||v_dimension||':'||v_fingerprint));
  delete from private.omnira_public_order_rate_events where id in(select id from private.omnira_public_order_rate_events where occurred_at<now()-interval '24 hours' order by occurred_at limit 500);
  select count(*)::integer into v_count from private.omnira_public_order_rate_events where action=v_action and dimension=v_dimension and fingerprint=v_fingerprint and occurred_at>=now()-v_window;
  if v_count>=v_limit then
   select greatest(1,ceil(extract(epoch from (min(occurred_at)+v_window-now())))::integer) into v_retry from private.omnira_public_order_rate_events
    where action=v_action and dimension=v_dimension and fingerprint=v_fingerprint and occurred_at>=now()-v_window;
   return jsonb_build_object('allowed',false,'retry_after',coalesce(v_retry,60),'reason','rate_limit','dimension',v_dimension);
  end if;
  insert into private.omnira_public_order_rate_events(action,dimension,fingerprint) values(v_action,v_dimension,v_fingerprint);
 end loop;
 return jsonb_build_object('allowed',true);
end;$function$;