alter table public.business_activity_participants
  add column if not exists owner_edit_token_hash text,
  add column if not exists tree_customization jsonb not null default
    '{"tree_color":"#2F6B4F","ornament_color":"#D94F4F","lights_color":"#F6D36B","background_color":"#F7F0E5","decoration":"classic","topper":"star"}'::jsonb;

create or replace function public.create_business_activity_participant_v2(
  p_business_id uuid, p_activity_slug text, p_display_name text,
  p_parent_token text default null, p_visitor_key text default null
)
returns table(participant_token text, participant_name text, parent_name text, edit_token text)
language plpgsql security definer set search_path = ''
as $function$
declare
  v_activity public.business_activities%rowtype;
  v_parent public.business_activity_participants%rowtype;
  v_participant public.business_activity_participants%rowtype;
  v_name text := btrim(coalesce(p_display_name,''));
  v_visitor text := btrim(coalesce(p_visitor_key,''));
  v_edit_token text := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
begin
  if length(v_name)<2 or length(v_name)>80 then raise exception 'Escribe un nombre de entre 2 y 80 caracteres.'; end if;
  if length(v_visitor)<16 or length(v_visitor)>96 then raise exception 'No se pudo validar esta sesión. Recarga la página e inténtalo de nuevo.'; end if;
  select a.* into v_activity from public.business_activities a
  join public.businesses b on b.id=a.business_id and b.status='active'
  join public.business_app_settings app on app.business_id=b.id and app.online_store_enabled is true and app.activities_enabled is true
  where a.business_id=p_business_id and a.slug=lower(trim(coalesce(p_activity_slug,'')))
    and a.status='active' and a.archived_at is null
    and (a.starts_at is null or a.starts_at<=now()) and (a.ends_at is null or a.ends_at>now())
    and coalesce(a.public_config->>'experience_mode','')='gift_tree' limit 1;
  if not found then raise exception 'Esta actividad no está disponible.'; end if;
  perform private.enforce_business_activity_rate_limit(p_business_id,v_activity.id,v_visitor,'participant_create',4,interval '24 hours');
  if nullif(trim(coalesce(p_parent_token,'')),'') is not null then
    select p.* into v_parent from public.business_activity_participants p
    where p.activity_id=v_activity.id and p.business_id=p_business_id
      and p.share_token=p_parent_token and p.is_active is true limit 1;
    if not found then raise exception 'El enlace de invitación ya no está disponible.'; end if;
  end if;
  insert into public.business_activity_participants(business_id,activity_id,parent_participant_id,display_name,owner_edit_token_hash)
  values(p_business_id,v_activity.id,case when v_parent.id is null then null else v_parent.id end,
    v_name,pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_edit_token,'UTF8')),'hex'))
  returning * into v_participant;
  insert into public.business_activity_events(business_id,activity_id,participant_id,visitor_key,event_type)
  values(p_business_id,v_activity.id,v_participant.id,v_visitor,'participant_created');
  return query select v_participant.share_token,v_participant.display_name,
    case when v_parent.id is null then null else v_parent.display_name end,v_edit_token;
end;
$function$;

create or replace function public.get_business_activity_tree(p_business_id uuid,p_activity_slug text,p_participant_token text)
returns jsonb language sql stable security definer set search_path = ''
as $function$
select jsonb_build_object(
 'participant',jsonb_build_object('name',p.display_name,'token',p.share_token,'created_at',p.created_at),
 'customization',coalesce(p.tree_customization,'{}'::jsonb),
 'gift_count',(select count(*) from public.business_activity_gifts gc where gc.recipient_participant_id=p.id and gc.status='visible'),
 'gifts',coalesce((select jsonb_agg(jsonb_build_object('id',recent.id,'sender_name',recent.sender_name,'message',recent.message,'created_at',recent.created_at) order by recent.created_at desc)
  from (select g.id,g.sender_name,g.message,g.created_at from public.business_activity_gifts g
   where g.recipient_participant_id=p.id and g.status='visible' order by g.created_at desc limit 100) recent),'[]'::jsonb)
)
from public.business_activity_participants p
join public.business_activities a on a.id=p.activity_id
join public.businesses b on b.id=a.business_id and b.status='active'
join public.business_app_settings app on app.business_id=b.id and app.online_store_enabled is true and app.activities_enabled is true
where p.business_id=p_business_id and a.slug=lower(trim(coalesce(p_activity_slug,'')))
and a.status='active' and a.archived_at is null
and (a.starts_at is null or a.starts_at<=now()) and (a.ends_at is null or a.ends_at>now())
and coalesce(a.public_config->>'experience_mode','')='gift_tree'
and p.share_token=p_participant_token and p.is_active is true limit 1;
$function$;

create or replace function public.update_business_activity_tree(
 p_business_id uuid,p_activity_slug text,p_participant_token text,p_edit_token text,
 p_display_name text,p_customization jsonb,p_visitor_key text
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
 v_activity public.business_activities%rowtype;
 v_participant public.business_activity_participants%rowtype;
 v_name text:=btrim(coalesce(p_display_name,''));
 v_visitor text:=btrim(coalesce(p_visitor_key,''));
 v_input jsonb:=coalesce(p_customization,'{}'::jsonb);
 v_tree text:=coalesce(v_input->>'tree_color','#2F6B4F');
 v_ornament text:=coalesce(v_input->>'ornament_color','#D94F4F');
 v_lights text:=coalesce(v_input->>'lights_color','#F6D36B');
 v_background text:=coalesce(v_input->>'background_color','#F7F0E5');
 v_decoration text:=coalesce(v_input->>'decoration','classic');
 v_topper text:=coalesce(v_input->>'topper','star');
 v_clean jsonb;
begin
 if length(v_name)<2 or length(v_name)>80 then raise exception 'El nombre debe tener entre 2 y 80 caracteres.'; end if;
 if length(v_visitor)<16 or length(v_visitor)>96 then raise exception 'No se pudo validar esta sesión.'; end if;
 if length(coalesce(p_edit_token,''))<32 or length(p_edit_token)>128 then raise exception 'No tienes permiso para editar este arbolito.'; end if;
 if v_tree !~ '^#[0-9A-Fa-f]{6}$' or v_ornament !~ '^#[0-9A-Fa-f]{6}$'
  or v_lights !~ '^#[0-9A-Fa-f]{6}$' or v_background !~ '^#[0-9A-Fa-f]{6}$' then
  raise exception 'Uno de los colores seleccionados no es válido.';
 end if;
 if v_decoration not in ('classic','minimal','festive') then raise exception 'La decoración seleccionada no es válida.'; end if;
 if v_topper not in ('star','bow','snowflake') then raise exception 'El adorno superior no es válido.'; end if;
 select a.* into v_activity from public.business_activities a
 join public.businesses b on b.id=a.business_id and b.status='active'
 join public.business_app_settings app on app.business_id=b.id and app.online_store_enabled is true and app.activities_enabled is true
 where a.business_id=p_business_id and a.slug=lower(trim(coalesce(p_activity_slug,'')))
  and a.status='active' and a.archived_at is null
  and (a.starts_at is null or a.starts_at<=now()) and (a.ends_at is null or a.ends_at>now())
  and coalesce(a.public_config->>'experience_mode','')='gift_tree' limit 1;
 if not found then raise exception 'Esta actividad no está disponible.'; end if;
 perform private.enforce_business_activity_rate_limit(p_business_id,v_activity.id,v_visitor,'tree_customize',30,interval '1 hour');
 select p.* into v_participant from public.business_activity_participants p
 where p.business_id=p_business_id and p.activity_id=v_activity.id
  and p.share_token=p_participant_token and p.is_active is true
  and p.owner_edit_token_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_edit_token,'UTF8')),'hex')
 limit 1;
 if not found then raise exception 'No tienes permiso para editar este arbolito. Abre el enlace desde el dispositivo donde lo creaste.'; end if;
 v_clean:=jsonb_build_object('tree_color',v_tree,'ornament_color',v_ornament,'lights_color',v_lights,
  'background_color',v_background,'decoration',v_decoration,'topper',v_topper);
 update public.business_activity_participants set display_name=v_name,tree_customization=v_clean where id=v_participant.id;
 return jsonb_build_object('success',true,'name',v_name,'customization',v_clean);
end;
$function$;

revoke execute on function public.create_business_activity_participant_v2(uuid,text,text,text,text) from public,authenticated;
grant execute on function public.create_business_activity_participant_v2(uuid,text,text,text,text) to anon;
revoke execute on function public.update_business_activity_tree(uuid,text,text,text,text,jsonb,text) from public,authenticated;
grant execute on function public.update_business_activity_tree(uuid,text,text,text,text,jsonb,text) to anon;
revoke execute on function public.get_business_activity_tree(uuid,text,text) from public,authenticated;
grant execute on function public.get_business_activity_tree(uuid,text,text) to anon;
