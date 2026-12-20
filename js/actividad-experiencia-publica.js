import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { resolvePublicBusiness, publicBusinessUrl, applyPublicBusinessIdentity } from "./public-business.js?v=20261219-public-activity-experience-04";

const supabase=createClient("https://lljlmyshxijzuzyzafxa.supabase.co","sb_publishable_Tn9HC6_IA7wrlEmiFS7Beg_KHQd0alK");
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
let business=null, activity=null, tree=null, recipientToken=params.get("arbol")||"", visitorKey="";
const ownTokenKey=()=> "omnira:activity-own-tree:"+business.businessId+":"+activitySlug;
const ownEditTokenKey=()=> "omnira:activity-own-edit:"+business.businessId+":"+activitySlug;
const defaultTreeCustomization={tree_color:"#2F6B4F",ornament_color:"#D94F4F",lights_color:"#F6D36B",background_color:"#F7F0E5",decoration:"classic",topper:"star"};
const validHex=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value||""))?value:fallback;
function readTreeCustomization(){const c=tree?.customization||{};return {...defaultTreeCustomization,...c,tree_color:validHex(c.tree_color,defaultTreeCustomization.tree_color),ornament_color:validHex(c.ornament_color,defaultTreeCustomization.ornament_color),lights_color:validHex(c.lights_color,defaultTreeCustomization.lights_color),background_color:validHex(c.background_color,defaultTreeCustomization.background_color)};}
function customizationFromForm(){return {tree_color:$("treeColor").value,ornament_color:$("ornamentColor").value,lights_color:$("lightsColor").value,background_color:$("treeBackground").value,decoration:$("treeDecoration").value,topper:$("treeTopper").value};}
function renderTreeArtwork(custom=readTreeCustomization()){
 const root=$("treeArtwork");if(!root)return;
 const treeColor=validHex(custom.tree_color,defaultTreeCustomization.tree_color),ornament=validHex(custom.ornament_color,defaultTreeCustomization.ornament_color),lights=validHex(custom.lights_color,defaultTreeCustomization.lights_color),background=validHex(custom.background_color,defaultTreeCustomization.background_color);
 const style=["classic","minimal","festive"].includes(custom.decoration)?custom.decoration:"classic";
 const topper=({star:"★",bow:"🎀",snowflake:"❄"})[custom.topper]||"★";
 const circles=style==="minimal"?[[120,91,6],[94,142,6],[145,151,6]]:style==="festive"?[[120,91,7],[93,126,7],[145,130,7],[78,166,7],[120,174,7],[162,166,7],[105,204,7],[137,205,7]]:[[120,91,7],[94,132,7],[145,137,7],[82,169,7],[120,175,7],[158,170,7]];
 const lightsPoints=style==="minimal"?[]:[[110,116],[132,143],[104,158],[140,183],[116,197],[91,184],[150,113]];
 root.style.background=background;
 root.innerHTML='<svg viewBox="0 0 240 270" width="240" height="270" aria-hidden="true" focusable="false"><text x="120" y="34" text-anchor="middle" font-size="29">'+topper+'</text><path d="M120 48 L72 119 H94 L56 171 H91 L42 222 H198 L149 171 H184 L146 119 H168 Z" fill="'+treeColor+'" stroke="rgba(0,0,0,.08)" stroke-width="2"/><rect x="108" y="220" width="24" height="27" rx="3" fill="#8B5A3C"/>'+circles.map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+ornament+'" stroke="rgba(255,255,255,.75)" stroke-width="2"/>').join("")+lightsPoints.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+lights+'" stroke="#fff" stroke-width="1.5"/>').join("")+'</svg>';
}
async function claimLegacyTreeEditKey(){
 try{
  const existing=localStorage.getItem(ownEditTokenKey());if(existing)return;
  const {data,error}=await supabase.rpc("claim_business_activity_tree_edit",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_participant_token:recipientToken,p_visitor_key:visitorKey});
  if(error||!data)return;
  localStorage.setItem(ownEditTokenKey(),data);
  $("editTreeToggle").hidden=false;
 }catch(e){console.warn("Tree edit recovery unavailable:",e?.message||e);}
}
function fillTreeCustomizationForm(){
 const c=readTreeCustomization();
 $("editTreeName").value=tree?.participant?.name||"";
 $("treeColor").value=c.tree_color;$("ornamentColor").value=c.ornament_color;$("lightsColor").value=c.lights_color;$("treeBackground").value=c.background_color;
 $("treeDecoration").value=c.decoration;$("treeTopper").value=c.topper;
 renderTreeArtwork(c);
}

const activitySlug=params.get("actividad")||"";
const labels={seasonal:"Campaña especial",challenge:"Reto",rewards:"Recompensas"};
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function getVisitorKey(){
 const key="omnira:activity-visitor:"+business.businessId+":"+activitySlug;
 try{let value=localStorage.getItem(key);if(!value){value=crypto.randomUUID().replaceAll("-","")+crypto.randomUUID().replaceAll("-","");localStorage.setItem(key,value);}return value;}
 catch{return crypto.randomUUID().replaceAll("-","")+crypto.randomUUID().replaceAll("-","");}
}
function status(message,error=false){const exp=$("activityExperienceView");const el=exp&&!exp.hidden?$("experienceStatus"):$("activitiesStatus");if(!el)return;el.hidden=false;el.textContent=message;el.classList.toggle("is-error",error);}
function activityUrl(token=""){return publicBusinessUrl("actividades/index.html",{actividad:activity.slug,arbol:token},business);}
function storageImage(path){
 if(!path)return "";
 if(/^https?:\/\//i.test(path))return path;
 return supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}
async function track(type,productId=null){
 try{await supabase.rpc("track_business_activity_event",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_event_type:type,p_visitor_key:visitorKey,p_participant_token:recipientToken||null,p_product_id:productId});}catch(e){console.warn("Activity tracking:",e?.message||e);}
}
function renderProducts(){
 const config=activity.config||{},products=activity.products||[];
 const section=$("activityProducts");if(!section)return;
 if(!products.length){section.hidden=true;return;}
 $("activityProductsTitle").textContent=config.product_headline||"Descubre las novedades de la tienda";
 $("activityProductsSubtitle").textContent=config.product_subtitle||"Productos seleccionados para ti.";
 const grid=$("activityProductsGrid");grid.replaceChildren();
 for(const product of products){
  const card=document.createElement("article");card.className="activity-product";
  const image=storageImage(product.image_path);
  const link=publicBusinessUrl("catalogo/index.html",{tienda:product.store_slug||"",producto:product.id},business);
  card.innerHTML=(image?'<img loading="lazy" alt="'+esc(product.name)+'" src="'+esc(image)+'">':'<div class="activity-product-placeholder" aria-hidden="true">✦</div>')+
   '<div class="activity-product-copy"><strong>'+esc(product.name)+'</strong><p>'+esc(product.description||"")+'</p><span>'+new Intl.NumberFormat("es-NI",{style:"currency",currency:product.currency==="NIO"?"NIO":(product.currency||"NIO")}).format(Number(product.price)||0)+'</span><a href="'+esc(link)+'">Ver producto ↗</a></div>';
  card.querySelector("a").addEventListener("click",()=>track("product_click",product.id));
  grid.append(card);
  track("product_impression",product.id);
 }
 section.hidden=false;
}
function renderTree(){
 const p=tree?.participant;if(!p){status("No encontramos este arbolito.",true);return;}
 const customization=readTreeCustomization();
 renderTreeArtwork(customization);
 $("experienceIntro").hidden=true;$("createTreePanel").hidden=true;$("treePanel").hidden=false;
 $("treeOwnerName").textContent=p.name;
 $("treeTitle").textContent=activity.config?.tree_title||"Mi arbolito";
 const treeDescription=$("treeDescription");if(treeDescription)treeDescription.textContent=activity.config?.tree_description||"Comparte tu arbolito y recibe regalos.";
 const gifts=tree.gifts||[];$("giftCount").textContent=Number(tree.gift_count??gifts.length)+" regalo"+(Number(tree.gift_count??gifts.length)===1?"":"s");
 const list=$("giftList");list.replaceChildren();
 if(!gifts.length){const empty=document.createElement("p");empty.className="activity-empty";empty.textContent="Todavía no hay regalos. Comparte tu arbolito para recibir el primero.";list.append(empty);}
 else for(const gift of gifts){
  const item=document.createElement("article");item.className="gift-card";
  const name=document.createElement("strong");name.textContent=gift.sender_name;
  const kind=document.createElement("span");kind.className="gift-kind";kind.textContent=gift.gift_type==="product"?"🎁 Regalo del catálogo":"✨ Regalo virtual";
  item.append(name,kind);
  if(gift.gift_type==="product"&&gift.product_name){
   const product=document.createElement("div");product.className="gift-product";
   if(gift.product_image_path){const image=document.createElement("img");image.src=storageImage(gift.product_image_path);image.alt=gift.product_name;image.loading="lazy";product.append(image);}
   const detail=document.createElement("div");detail.className="gift-product-detail";
   const title=document.createElement("strong");title.textContent=gift.product_name;detail.append(title);
   if(gift.product_price!==null&&gift.product_price!==undefined){const price=document.createElement("span");price.textContent=new Intl.NumberFormat("es-NI",{style:"currency",currency:gift.product_currency||"NIO"}).format(Number(gift.product_price)||0);detail.append(price);}
   product.append(detail);item.append(product);
  }
  const msg=document.createElement("p");msg.textContent=gift.message;const date=document.createElement("small");date.textContent=new Date(gift.created_at).toLocaleDateString("es-NI",{dateStyle:"medium"});item.append(msg,date);list.append(item);
 }
 $("giftPrompt").textContent=activity.config?.gift_prompt||"Déjale un regalo y un mensaje.";
 const giftProductSelect=$("giftProduct");if(giftProductSelect){
  giftProductSelect.replaceChildren(new Option("Selecciona un producto","")); 
  for(const product of (activity.products||[])){const option=new Option(product.name,product.id);giftProductSelect.add(option);}
  const hasProducts=(activity.products||[]).length>0;$("giftProductChoice").hidden=!hasProducts;
  if(!hasProducts){$("giftType").value="virtual";$("giftType").disabled=true;}else $("giftType").disabled=false;
  giftProductSelect.required=$("giftType").value==="product";
  giftProductSelect.disabled=$("giftType").value!=="product";
 }
 const ownToken=(()=>{try{return localStorage.getItem(ownTokenKey())||"";}catch{return "";}})();const isOwnTree=ownToken===recipientToken;
 $("giftForm").hidden=isOwnTree;$("inviteOwnTree").hidden=isOwnTree;const hasEditKey=(()=>{try{return !!localStorage.getItem(ownEditTokenKey());}catch{return false;}})();$("editTreeToggle").hidden=!(isOwnTree&&hasEditKey);if(isOwnTree&&!hasEditKey)claimLegacyTreeEditKey();
 $("treeCustomizationForm").hidden=true;
 $("activityShare").hidden=false;const wa=$("activityWhatsApp");if(wa){const shareText="Te comparto mi arbolito de "+business.businessName+". ¡Déjame un regalo! "+activityUrl(recipientToken);wa.href="https://wa.me/?text="+encodeURIComponent(shareText);wa.onclick=()=>track("share");}
}
async function loadTree(token){
 recipientToken=token;
 const {data,error}=await supabase.rpc("get_business_activity_tree",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_participant_token:token});
 if(error)throw error;if(!data)throw new Error("Este arbolito no existe o ya no está disponible.");
 tree=data;renderTree();
}
async function createTree(name,parentToken=null){
 const {data,error}=await supabase.rpc("create_business_activity_participant_v2",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_display_name:name,p_parent_token:parentToken,p_visitor_key:visitorKey});
 if(error)throw error;
 const row=Array.isArray(data)?data[0]:data;if(!row?.participant_token)throw new Error("No se pudo crear tu arbolito.");
 recipientToken=row.participant_token;try{localStorage.setItem(ownTokenKey(),recipientToken);if(row.edit_token)localStorage.setItem(ownEditTokenKey(),row.edit_token);}catch{}history.replaceState({}, "", activityUrl(recipientToken));
 await loadTree(recipientToken);
 if(activity.config?.show_products_after_create!==false)renderProducts();
 $("createTreePanel").hidden=true;$("treePanel").hidden=false;
 status("Tu arbolito está listo. Comparte tu enlace para recibir regalos.");
}
async function saveTreeCustomization(event){
 event.preventDefault();
 const button=$("saveTreeCustomization");button.disabled=true;
 try{
  const editToken=(()=>{try{return localStorage.getItem(ownEditTokenKey())||"";}catch{return "";}})();
  if(!editToken)throw new Error("No encontramos la clave privada de edición en este dispositivo. Este arbolito debe editarse desde el dispositivo donde fue creado.");
  const {error}=await supabase.rpc("update_business_activity_tree",{
   p_business_id:business.businessId,p_activity_slug:activitySlug,p_participant_token:recipientToken,
   p_edit_token:editToken,p_display_name:$("editTreeName").value.trim(),
   p_customization:customizationFromForm(),p_visitor_key:visitorKey
  });
  if(error)throw error;
  await loadTree(recipientToken);
  $("treeCustomizationForm").hidden=true;$("editTreeToggle").hidden=false;
  status("Tu arbolito se actualizó correctamente.");
 }catch(e){status(e.message||"No se pudo guardar la personalización.",true);}
 finally{button.disabled=false;}
}
async function submitGift(event){
 event.preventDefault();const button=$("sendGift");button.disabled=true;
 try{
  const form=new FormData(event.currentTarget);
  const giftType=String(form.get("gift_type")||"virtual");
  const productId=giftType==="product"?String(form.get("product_id")||""):null;
  if(giftType==="product"&&!productId)throw new Error("Selecciona el producto que quieres regalar.");
  const {error}=await supabase.rpc("submit_business_activity_gift_v2",{p_business_id:business.businessId,p_activity_slug:activitySlug,p_recipient_token:recipientToken,p_sender_name:String(form.get("sender_name")||"").trim(),p_message:String(form.get("message")||"").trim(),p_sender_token:(()=>{try{return localStorage.getItem(ownTokenKey())||null;}catch{return null;}})(),p_visitor_key:visitorKey,p_gift_type:giftType,p_product_id:productId});
  if(error)throw error;
  await loadTree(recipientToken);$("giftForm").reset();status(activity.config?.gift_success_message||"Tu regalo fue enviado.");
  if(activity.config?.show_products_after_gift!==false)renderProducts();
  $("inviteOwnTree").hidden=false;
 }catch(e){status(e.message||"No se pudo enviar el regalo.",true);}finally{button.disabled=false;}
}
async function shareTree(){
 const url=activityUrl(recipientToken),text="Te comparto mi arbolito de "+business.businessName+". ¡Déjame un regalo!";
 await track("share");
 try{
  if(navigator.share)await navigator.share({title:activity.title,text,url});
  else{await navigator.clipboard.writeText(url);status("Enlace copiado. Ya puedes compartirlo.");}
 }catch(e){if(e.name!=="AbortError"){try{await navigator.clipboard.writeText(url);status("Enlace copiado.");}catch{status(url);}}}
}
function renderActivity(){
 $("activitiesListView").hidden=true;$("activityExperienceView").hidden=false;
 document.title=activity.title+" | "+business.businessName;
 $("experienceEyebrow").textContent=labels[activity.activity_type]||"Actividad especial";
 $("experienceTitle").textContent=activity.headline||activity.title;
 $("experienceSubtitle").textContent=activity.subtitle||"Participa y comparte";
 $("experienceBusiness").textContent=business.businessName;
 const cover=$("experienceCover");if(activity.cover_image_url){cover.src=activity.cover_image_url;cover.hidden=false;}else cover.hidden=true;
 const interactive=activity.config?.experience_mode==="gift_tree";
 $("treeTitle").textContent=interactive?(activity.config?.tree_title||"Mi arbolito"):(activity.headline||activity.title);
 $("createTreeDescription").textContent=interactive?(activity.config?.tree_description||"Crea tu arbolito y compártelo con tus contactos."):(activity.subtitle||"Conoce esta actividad especial.");
 const treeMark=document.querySelector(".tree-mark");if(treeMark)treeMark.hidden=!interactive;
 $("createTreePanel").hidden=!interactive;$("treePanel").hidden=true;
 if(!interactive){$("experienceIntro").hidden=false;return;}
 $("createTreeForm").addEventListener("submit",async e=>{e.preventDefault();const b=$("createTreeSubmit");b.disabled=true;try{await createTree($("treeName").value.trim(),recipientToken||null);}catch(err){status(err.message||"No se pudo crear tu arbolito.",true);}finally{b.disabled=false;}});
 $("giftForm").addEventListener("submit",submitGift);
 $("giftType").addEventListener("change",()=>{const productMode=$("giftType").value==="product";$("giftProduct").disabled=!productMode;$("giftProduct").required=productMode;if(!productMode)$("giftProduct").value="";});
 $("editTreeToggle").addEventListener("click",()=>{fillTreeCustomizationForm();$("treeCustomizationForm").hidden=false;$("editTreeToggle").hidden=true;});
 $("cancelTreeCustomization").addEventListener("click",()=>{$("treeCustomizationForm").hidden=true;$("editTreeToggle").hidden=false;renderTreeArtwork();});
 $("treeCustomizationForm").addEventListener("input",()=>renderTreeArtwork(customizationFromForm()));
 $("treeCustomizationForm").addEventListener("change",()=>renderTreeArtwork(customizationFromForm()));
 $("treeCustomizationForm").addEventListener("submit",saveTreeCustomization);
 $("activityShare").addEventListener("click",shareTree);
 $("inviteOwnTree").addEventListener("click",()=>{ $("treePanel").hidden=true;$("experienceIntro").hidden=true;$("createTreePanel").hidden=false;$("treeName").value=$("senderName").value.trim();$("createTreeDescription").textContent=activity.config?.invitation_prompt||"Crea tu propio arbolito y compártelo con tus contactos.";status("Crea tu arbolito. Quedará vinculado a la persona que te invitó.");$("treeName").focus(); });
 if(recipientToken){loadTree(recipientToken).catch(e=>status(e.message,true));}
 else{$("treePanel").hidden=true;$("experienceIntro").hidden=false;}
}function renderList(rows){
 const root=$("publicActivitiesList");root.replaceChildren();
 if(!rows.length){status("Este negocio todavía no tiene actividades publicadas.");return;}
 status(rows.length+" actividad"+(rows.length===1?"":"es")+" disponible"+(rows.length===1?"":"s"));
 for(const row of rows){const card=document.createElement("article");card.className="activity-card";const cover=document.createElement("div");cover.className="activity-card-cover";if(row.cover_image_url){const img=document.createElement("img");img.src=row.cover_image_url;img.alt="";cover.append(img);}const content=document.createElement("div");content.className="activity-card-content";content.innerHTML='<p class="activity-card-type">'+esc(labels[row.activity_type]||"Actividad")+'</p><h2>'+esc(row.public_headline||row.title)+'</h2><p class="activity-card-subtitle">'+esc(row.public_subtitle||"Participa y descubre sorpresas")+'</p><p class="activity-card-description">Una experiencia especial organizada por '+esc(business.businessName)+'.</p><a class="activity-open-link" href="'+esc(publicBusinessUrl("actividades/index.html",{actividad:row.slug},business))+'">Conocer actividad ↗</a>';card.append(cover,content);root.append(card);}
}
async function init(){
 try{
  business=await resolvePublicBusiness(supabase);applyPublicBusinessIdentity(business);visitorKey=getVisitorKey();
  const back=$("activityBackHome");if(back)back.href=publicBusinessUrl("./",{},business);
  const brand=$("activityBrand");if(brand){brand.textContent=business.businessName;brand.href=publicBusinessUrl("./",{},business);}
  if(activitySlug){
   const {data,error}=await supabase.rpc("get_public_activity_detail",{p_business_id:business.businessId,p_activity_slug:activitySlug});
   if(error)throw error;if(!data)throw new Error("Esta actividad no está disponible o ya finalizó.");
   activity=data;
   if(activity.config?.experience_mode!=="gift_tree"){throw new Error("Esta actividad todavía no tiene una experiencia pública habilitada.");}
   renderActivity();track("page_view");
  }else{
   const {data,error}=await supabase.rpc("get_public_business_activities",{p_business_id:business.businessId});
   if(error)throw error;renderList(Array.isArray(data)?data:[]);
  }
 }catch(e){status(e.message||"No se pudo cargar la actividad.",true);}
}
init();
