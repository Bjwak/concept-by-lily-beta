import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { resolvePublicBusiness, publicBusinessUrl, applyPublicBusinessIdentity } from "./public-business.js?v=20261219-public-activity-experience-04";

const supabase=createClient("https://lljlmyshxijzuzyzafxa.supabase.co","sb_publishable_Tn9HC6_IA7wrlEmiFS7Beg_KHQd0alK");
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
let business=null, activity=null, tree=null, recipientToken=params.get("arbol")||"", visitorKey="";
const ownTokenKey=()=> "omnira:activity-own-tree:"+business.businessId+":"+activitySlug;
const ownEditTokenKey=()=> "omnira:activity-own-edit:"+business.businessId+":"+activitySlug;
const defaultTreeCustomization={tree_color:"#2F6B4F",ornament_color:"#D94F4F",lights_color:"#F6D36B",background_color:"#F7F0E5",decoration:"classic",topper:"star",light_mode:"multicolor",light_shape:"round"};
const validHex=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value||""))?value:fallback;
function readTreeCustomization(){const c=tree?.customization||{};return {...defaultTreeCustomization,...c,tree_color:validHex(c.tree_color,defaultTreeCustomization.tree_color),ornament_color:validHex(c.ornament_color,defaultTreeCustomization.ornament_color),lights_color:validHex(c.lights_color,defaultTreeCustomization.lights_color),background_color:validHex(c.background_color,defaultTreeCustomization.background_color)};}
function customizationFromForm(){return {tree_color:$("treeColor").value,ornament_color:$("ornamentColor").value,lights_color:$("lightsColor").value,background_color:$("treeBackground").value,decoration:$("treeDecoration").value,topper:$("treeTopper").value,light_mode:$("lightMode").value,light_shape:$("lightShape").value};}
function renderTreeArtwork(custom=readTreeCustomization()){
 const root=$("treeArtwork");if(!root)return;
 const treeColor=validHex(custom.tree_color,defaultTreeCustomization.tree_color),ornament=validHex(custom.ornament_color,defaultTreeCustomization.ornament_color),lights=validHex(custom.lights_color,defaultTreeCustomization.lights_color),background=validHex(custom.background_color,defaultTreeCustomization.background_color);
 const style=["classic","minimal","festive"].includes(custom.decoration)?custom.decoration:"classic";
 const topper=({star:"★",bow:"🎀",snowflake:"❄"})[custom.topper]||"★";
 const lightMode=["multicolor","warm","cool","rainbow","single"].includes(custom.light_mode)?custom.light_mode:"multicolor";
 const lightShape=["round","star","diamond"].includes(custom.light_shape)?custom.light_shape:"round";
 const palettes={multicolor:["#FF4F64","#FFD447","#48C9F0","#C77DFF","#70D6A6","#FF9F43"],warm:["#FFF0A8","#FFC65C","#FF9B55","#FFE3B0","#F6D36B"],cool:["#8DEBFF","#7BA7FF","#C5A5FF","#A6F4E2","#E3F5FF"],rainbow:["#FF4057","#FF9B38","#FFE04A","#5AD47B","#43B9F2","#9B72F5"],single:[lights,lights,lights,lights,lights]};
 const bulbColors=palettes[lightMode];
 const ornaments=style==="minimal"?[[120,104,7],[91,157,7],[149,163,7]]:style==="festive"?[[120,95,8],[91,133,8],[150,137,8],[76,178,8],[120,185,8],[164,177,8],[103,213,8],[139,213,8]]:[[120,98,8],[94,139,8],[148,145,8],[80,179,8],[120,184,8],[160,178,8]];
 const bulbs=[[111,120],[135,139],[99,164],[145,174],[119,204],[82,190],[157,112],[127,164],[103,211],[151,205],[91,144],[140,190]];
 const bulbMarkup=bulbs.map(([x,y],i)=>{const color=bulbColors[i%bulbColors.length];const body=lightShape==="star"?'<path d="M0 -6 L1.7 -2 6 -2 2.7 1 4 5 -0 2.8 -4 5 -2.7 1 -6 -2 -1.7 -2Z" fill="'+color+'" stroke="#fff" stroke-width="1"/>':lightShape==="diamond"?'<path d="M0 -6 L5 0 0 6 -5 0Z" fill="'+color+'" stroke="#fff" stroke-width="1"/>':'<circle r="4.8" fill="'+color+'" stroke="#fff" stroke-width="1.4"/><circle cx="-1.5" cy="-1.8" r="1.5" fill="#fff" opacity=".8"/>';return '<g class="tree-bulb" style="--bulb-delay:'+((i%6)*.22)+'s" transform="translate('+x+' '+y+')"><circle r="9" fill="'+color+'" opacity=".22" filter="url(#bulbGlow)"/>'+body+'</g>';}).join("");
 root.style.background=background;
 root.innerHTML='<svg viewBox="0 0 280 330" width="280" height="330" role="presentation" focusable="false"><defs><linearGradient id="pineFront" x1="0" y1="0" x2="1" y2=".2"><stop offset="0" stop-color="'+treeColor+'"/><stop offset=".48" stop-color="'+treeColor+'"/><stop offset="1" stop-color="#102F25" stop-opacity=".88"/></linearGradient><linearGradient id="pineSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0C2C22" stop-opacity=".05"/><stop offset="1" stop-color="#071E18" stop-opacity=".58"/></linearGradient><linearGradient id="trunk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5D3828"/><stop offset=".45" stop-color="#B4774B"/><stop offset="1" stop-color="#573321"/></linearGradient><radialGradient id="bauble" cx=".3" cy=".22" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="'+ornament+'"/><stop offset="1" stop-color="'+ornament+'" stop-opacity=".72"/></radialGradient><filter id="bulbGlow" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="4"/></filter><filter id="treeShadow" x="-30%" y="-20%" width="160%" height="160%"><feDropShadow dx="0" dy="12" stdDeviation="9" flood-color="#17251d" flood-opacity=".2"/></filter></defs><ellipse cx="140" cy="305" rx="83" ry="12" fill="#5D594D" opacity=".15"/><g filter="url(#treeShadow)"><rect x="128" y="260" width="24" height="35" rx="4" fill="url(#trunk)"/><path d="M140 38 L79 132 H103 L58 194 H94 L35 265 H245 L186 194 H222 L177 132 H201 Z" fill="url(#pineFront)" stroke="#174332" stroke-width="2"/><path d="M140 38 L201 132 L177 132 L222 194 L186 194 L245 265 L140 265 Z" fill="url(#pineSide)" opacity=".72"/><path d="M140 49 L105 130 M140 109 L85 192 M140 168 L69 258" stroke="#B7D8B7" stroke-opacity=".19" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M140 38 L79 132 H103 L58 194 H94 L35 265 H245 L186 194 H222 L177 132 H201 Z" fill="none" stroke="#D8E8D6" stroke-opacity=".16" stroke-width="2"/>'+ornaments.map(([x,y,r])=>'<g><circle cx="'+x+'" cy="'+y+'" r="'+(r+2)+'" fill="#10291F" opacity=".22"/><circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="url(#bauble)" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/><ellipse cx="'+(x-2)+'" cy="'+(y-3)+'" rx="2.5" ry="3.5" fill="#fff" opacity=".62"/></g>').join("")+bulbMarkup+'</g><text x="140" y="28" text-anchor="middle" font-size="32" style="paint-order:stroke;stroke:#fff;stroke-width:1.2px">'+topper+'</text></svg>';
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
 $("treeDecoration").value=c.decoration;$("treeTopper").value=c.topper;$("lightMode").value=c.light_mode||"multicolor";$("lightShape").value=c.light_shape||"round";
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
