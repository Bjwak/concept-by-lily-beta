create or replace function public.claim_business_activity_tree_edit(
 p_business_id uuid,p_activity_slug text,p_participant_token text,p_visitor_key text
)
returns text language plpgsql security definer set search_path = ''
as $function$
declare
 v_activity public.business_activities%rowtype;
 v_participant public.business_activity_participants%rowtype;
 v_edit_token text:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 v_visitor text:=btrim(coalesce(p_visitor_key,''));
begin
 if length(v_visitor)<16 or length(v_visitor)>96 then raise exception 'No se pudo validar esta sesión.'; end if;
 select a.* into v_activity from public.business_activities a
 join public.businesses b on b.id=a.business_id and b.status='active'
 join public.business_app_settings app on app.business_id=b.id and app.online_store_enabled is true and app.activities_enabled is true
 where a.business_id=p_business_id and a.slug=lower(trim(coalesce(p_activity_slug,'')))
  and a.status='active' and a.archived_at is null
  and (a.starts_at is null or a.starts_at<=now()) and (a.ends_at is null or a.ends_at>now())
  and coalesce(a.public_config->>'experience_mode','')='gift_tree' limit 1;
 if not found then raise exception 'Esta actividad no está disponible.'; end if;
 perform private.enforce_business_activity_rate_limit(p_business_id,v_activity.id,v_visitor,'tree_claim_edit',3,interval '24 hours');
 select p.* into v_participant from public.business_activity_participants p
 where p.business_id=p_business_id and p.activity_id=v_activity.id
  and p.share_token=p_participant_token and p.is_active is true
  and p.owner_edit_token_hash is null
  and exists(select 1 from public.business_activity_events e
   where e.participant_id=p.id and e.activity_id=v_activity.id and e.business_id=p_business_id
    and e.event_type='participant_created' and e.visitor_key=v_visitor)
 for update;
 if not found then return null; end if;
 update public.business_activity_participants
 set owner_edit_token_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_edit_token,'UTF8')),'hex')
 where id=v_participant.id and owner_edit_token_hash is null;
 if not found then return null; end if;
 return v_edit_token;
end;
$function$;
revoke execute on function public.claim_business_activity_tree_edit(uuid,text,text,text) from public;
grant execute on function public.claim_business_activity_tree_edit(uuid,text,text,text) to anon,authenticated;
