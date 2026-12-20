-- Gift tree: support virtual gifts and catalog-product dedications.
alter table public.business_activity_gifts
  add column if not exists gift_type text not null default 'virtual',
  add column if not exists product_id uuid null references public.products(id) on delete set null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname='business_activity_gifts_gift_type_check') then
    alter table public.business_activity_gifts add constraint business_activity_gifts_gift_type_check
      check (gift_type in ('virtual','product'));
  end if;
end $$;

create or replace function public.submit_business_activity_gift_v2(
 p_business_id uuid,p_activity_slug text,p_recipient_token text,
 p_sender_name text,p_message text,p_sender_token text,
 p_visitor_key text,p_gift_type text,p_product_id uuid default null
)
returns uuid language plpgsql security definer set search_path = ''
as $function$
declare
 v_activity public.business_activities%rowtype;
 v_recipient public.business_activity_participants%rowtype;
 v_sender public.business_activity_participants%rowtype;
 v_gift_id uuid;
 v_name text:=btrim(coalesce(p_sender_name,''));
 v_message text:=btrim(coalesce(p_message,''));
 v_visitor text:=btrim(coalesce(p_visitor_key,''));
 v_gift_type text:=lower(btrim(coalesce(p_gift_type,'virtual')));
 v_product public.products%rowtype;
begin
 if length(v_name)<2 or length(v_name)>80 then raise exception 'Escribe tu nombre (2 a 80 caracteres).'; end if;
 if length(v_message)<1 or length(v_message)>500 then raise exception 'El mensaje debe tener entre 1 y 500 caracteres.'; end if;
 if length(v_visitor)<16 or length(v_visitor)>96 then raise exception 'No se pudo validar esta sesión. Recarga la página e inténtalo de nuevo.'; end if;
 if v_gift_type not in ('virtual','product') then raise exception 'Selecciona un tipo de regalo válido.'; end if;
 if v_gift_type='product' and p_product_id is null then raise exception 'Selecciona un producto para regalar.'; end if;
 if v_gift_type='virtual' and p_product_id is not null then raise exception 'El regalo virtual no debe incluir un producto.'; end if;
 select a.* into v_activity from public.business_activities a
 join public.businesses b on b.id=a.business_id and b.status='active'
 join public.business_app_settings app on app.business_id=b.id and app.online_store_enabled is true and app.activities_enabled is true
 where a.business_id=p_business_id and a.slug=lower(trim(coalesce(p_activity_slug,'')))
  and a.status='active' and a.archived_at is null
  and (a.starts_at is null or a.starts_at<=now()) and (a.ends_at is null or a.ends_at>now())
  and coalesce(a.public_config->>'experience_mode','')='gift_tree' limit 1;
 if not found then raise exception 'Esta actividad no está disponible.'; end if;
 if v_gift_type='product' then
  select p.* into v_product from public.products p join public.stores s on s.id=p.store_id
  where p.id=p_product_id and s.business_id=p_business_id and s.is_active is true
   and p.is_active is true and p.is_archived is false
   and p.id::text in (select jsonb_array_elements_text(coalesce(v_activity.public_config->'promoted_product_ids','[]'::jsonb))) limit 1;
  if not found then raise exception 'Este producto ya no está disponible para regalar.'; end if;
 end if;
 perform private.enforce_business_activity_rate_limit(p_business_id,v_activity.id,v_visitor,'gift_submit',12,interval '1 hour');
 select p.* into v_recipient from public.business_activity_participants p
 where p.activity_id=v_activity.id and p.business_id=p_business_id
  and p.share_token=p_recipient_token and p.is_active is true limit 1;
 if not found then raise exception 'No encontramos este arbolito.'; end if;
 if nullif(trim(coalesce(p_sender_token,'')),'') is not null then
  select p.* into v_sender from public.business_activity_participants p
  where p.activity_id=v_activity.id and p.business_id=p_business_id
   and p.share_token=p_sender_token and p.is_active is true limit 1;
  if found and v_sender.id=v_recipient.id then raise exception 'No puedes dejarte un regalo a tu propio arbolito.'; end if;
 end if;
 insert into public.business_activity_gifts(business_id,activity_id,recipient_participant_id,sender_participant_id,sender_name,message,gift_type,product_id)
 values(p_business_id,v_activity.id,v_recipient.id,case when v_sender.id is null then null else v_sender.id end,
  v_name,v_message,v_gift_type,case when v_gift_type='product' then v_product.id else null end)
 returning id into v_gift_id;
 insert into public.business_activity_events(business_id,activity_id,participant_id,visitor_key,event_type)
 values(p_business_id,v_activity.id,v_recipient.id,v_visitor,'gift_sent');
 return v_gift_id;
end;
$function$;
revoke execute on function public.submit_business_activity_gift_v2(uuid,text,text,text,text,text,text,text,uuid) from public,authenticated;
grant execute on function public.submit_business_activity_gift_v2(uuid,text,text,text,text,text,text,text,uuid) to anon;

create or replace function public.get_business_activity_tree(p_business_id uuid,p_activity_slug text,p_participant_token text)
returns jsonb language sql stable security definer set search_path = ''
as $function$
select jsonb_build_object(
 'participant',jsonb_build_object('name',p.display_name,'token',p.share_token,'created_at',p.created_at),
 'customization',coalesce(p.tree_customization,'{}'::jsonb),
 'gift_count',(select count(*) from public.business_activity_gifts gc where gc.recipient_participant_id=p.id and gc.status='visible'),
 'gifts',coalesce((select jsonb_agg(jsonb_build_object(
  'id',recent.id,'sender_name',recent.sender_name,'message',recent.message,'created_at',recent.created_at,
  'gift_type',recent.gift_type,'product_id',recent.product_id,'product_name',recent.product_name,
  'product_price',recent.product_price,'product_currency',recent.product_currency,'product_image_path',recent.product_image_path
 ) order by recent.created_at desc) from (
  select g.id,g.sender_name,g.message,g.created_at,g.gift_type,g.product_id,pr.name as product_name,
   pr.price as product_price,pr.currency as product_currency,
   (select pi.image_path from public.product_images pi where pi.product_id=pr.id and pi.is_active is true
    order by pi.is_primary desc,pi.sort_order asc,pi.created_at asc limit 1) as product_image_path
  from public.business_activity_gifts g left join public.products pr on pr.id=g.product_id
  where g.recipient_participant_id=p.id and g.status='visible' order by g.created_at desc limit 100
 ) recent),'[]'::jsonb)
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
revoke execute on function public.get_business_activity_tree(uuid,text,text) from public,authenticated;
grant execute on function public.get_business_activity_tree(uuid,text,text) to anon;
