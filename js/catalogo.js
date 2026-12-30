import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { resolvePublicBusiness, publicBusinessUrl, applyPublicBusinessIdentity } from "./public-business.js?v=20261229-onboarding-industries-02";
import { syncPublicActivitiesLink } from "./public-activities.js?v=20261216-public-activities-01";
const supabase=createClient("https://lljlmyshxijzuzyzafxa.supabase.co","sb_publishable_Tn9HC6_IA7wrlEmiFS7Beg_KHQd0alK");
const PUBLIC_ORDER_GATEWAY="https://lljlmyshxijzuzyzafxa.supabase.co/functions/v1/public-order-gateway";
const PUBLIC_ANON_KEY="sb_publishable_Tn9HC6_IA7wrlEmiFS7Beg_KHQd0alK";
async function callPublicOrderGateway(action,phone,args={}){
 const response=await fetch(PUBLIC_ORDER_GATEWAY,{
  method:"POST",
  headers:{"Content-Type":"application/json","apikey":PUBLIC_ANON_KEY},
  body:JSON.stringify({action,phone,business_id:publicBusinessContext?.businessId,args})
 });
 const payload=await response.json().catch(()=>({error:"Respuesta inválida del servidor."}));
 if(!response.ok){
  const error=new Error(payload.error||"No fue posible completar la solicitud.");
  error.status=response.status;error.retryAfter=Number(payload.retry_after)||0;
  throw error;
 }
 return payload;
}
const cfg=window.CATALOG_CONFIG || {},$=id=>document.getElementById(id);
let publicBusinessContext = null;
let catalogPageTemplate = "original";
let catalogPresentationMode = "catalog";

// Mantiene el acceso al inicio fuera de cualquier contenedor/estilo de tienda.
// Se fuerza inline para evitar que personalizaciones de cada catálogo lo sobrescriban.
function enforceFixedBackHome(){
 const back=document.querySelector(".back-home");
 if(!back||!document.body)return;
 if(back.parentElement!==document.body)document.body.appendChild(back);
 const fixed={
  position:"fixed",top:"18px",left:"18px",right:"auto",bottom:"auto",
  zIndex:"1598",margin:"0",transform:"none",visibility:"visible",
  opacity:"1",pointerEvents:"auto"
 };
 for(const [key,value] of Object.entries(fixed))back.style.setProperty(key,value,"important");
}
enforceFixedBackHome();
window.addEventListener("DOMContentLoaded",enforceFixedBackHome,{once:true});
window.addEventListener("load",enforceFixedBackHome,{once:true});
const catalogUrlParams=new URLSearchParams(window.location.search);
const requestedProductId=catalogUrlParams.get("producto");
const requestedCategorySlug=String(catalogUrlParams.get("categoria")||"").trim().toLowerCase();
const orderTrackingOnly=(()=>{const params=new URLSearchParams(window.location.search);const hash=String(window.location.hash||"").replace(/^#/,"").toLowerCase();return hash==="ordertracking"||params.has("orderTracking")||["orders","pedidos","order-tracking"].includes(String(params.get("vista")||"").toLowerCase())})();
if(orderTrackingOnly){document.body.classList.add("order-tracking-only");document.documentElement.classList.add("order-tracking-only");}
let products=[],categories=[],activeCategory="all",cart=new Map(),selection=new Map(),quickViewProductId=null,quickViewImageIndex=0,quickViewHistoryOpen=false,cartRestoreFailed=false;
let requestedDeliveryDate="";

let catalogSettings={brand_name:"Tienda",whatsapp_number:"",show_prices:true,show_stock:true,show_out_of_stock:true,sale_mode:"stock",minimum_preparation_days:0,show_descriptions:true,show_store_switcher:true,show_product_search:true,show_category_filters:true,show_product_count:true,show_products:true,show_cart:true,show_order_tracking:true,show_footer:true,show_whatsapp_contact:true,accent_color:"",page_color:"",currency_code:"NIO",banner_path:null,banner_enabled:false,background_path:null,background_enabled:false,background_overlay:35};
const cartStorageKey=()=> "omnira:cart:global:"+(publicBusinessContext?.businessId||"unresolved");
function saveCartDraft(){
 if(cartRestoreFailed)return;
 try{
  const draft=[...cart.values()].map(item=>({variant_id:item.variant_id,store_id:item.store_id||cfg.storeId,store_name:item.store_name||cfg.storeName||"Tienda",store_slug:item.store_slug||cfg.storeSlug||null,quantity:item.quantity}));
  if(draft.length)localStorage.setItem(cartStorageKey(),JSON.stringify({version:2,updatedAt:Date.now(),items:draft,requested_delivery_date:requestedDeliveryDate,request_ids:Object.fromEntries(activeOrderRequestIds||[]),global_request_id:activeGlobalRequestId}));
  else localStorage.removeItem(cartStorageKey());
 }catch(e){console.warn("No se pudo guardar el carrito global:",e)}
}
async function restoreCartDraft(){
 cartRestoreFailed=false;
 try{
  const globalRaw=localStorage.getItem(cartStorageKey());
  const entries=[];
  if(globalRaw){const saved=JSON.parse(globalRaw);if(saved.version===2&&Array.isArray(saved.items)){entries.push(...saved.items);requestedDeliveryDate=String(saved.requested_delivery_date||'');if(saved.request_ids&&typeof saved.request_ids==="object")activeOrderRequestIds=new Map(Object.entries(saved.request_ids));if(saved.global_request_id)activeGlobalRequestId=saved.global_request_id;}}
  const legacyPrefix="concept-by-lily:cart:",legacyKeysToRemove=[];
  const legacyKeys=[];for(let index=0;index<localStorage.length;index++){const key=localStorage.key(index);if(key&&key.startsWith(legacyPrefix)&&!key.startsWith(legacyPrefix+"global:"))legacyKeys.push(key);}
  const legacyStoreIds=[...new Set(legacyKeys.map(key=>key.slice(legacyPrefix.length)).filter(id=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))];
  const {data:legacyStores,error:legacyStoreError}=legacyStoreIds.length?await supabase.from("stores").select("id").in("id",legacyStoreIds):{data:[],error:null};
  if(legacyStoreError)throw legacyStoreError;
  const validLegacyStoreIds=new Set((legacyStores||[]).map(store=>store.id));
  for(const key of legacyKeys){const storeId=key.slice(legacyPrefix.length);if(!validLegacyStoreIds.has(storeId))continue;const legacyRaw=localStorage.getItem(key);if(!legacyRaw)continue;const legacy=JSON.parse(legacyRaw);if(Array.isArray(legacy.items)){entries.push(...legacy.items.map(item=>({...item,store_id:storeId})));legacyKeysToRemove.push(key);}}
  const merged=new Map();
  for(const entry of entries){const id=String(entry.variant_id||"");const quantity=Math.floor(Number(entry.quantity));if(!id||!Number.isFinite(quantity)||quantity<1)continue;const current=merged.get(id);merged.set(id,{...entry,variant_id:id,quantity:(current?.quantity||0)+quantity});}
  const unique=[...merged.values()];
  if(!unique.length){saveCartDraft();return;}
  const variantIds=unique.map(item=>item.variant_id);
  const {data:variants,error:variantError}=await supabase.from("product_variants").select("id,product_id,sku,attributes,stock,price_override,discount_mode,discount_type,discount_value,discount_starts_at,discount_ends_at,is_active").in("id",variantIds).eq("is_active",true);
  if(variantError)throw variantError;
  const variantRows=variants||[],productIds=[...new Set(variantRows.map(v=>v.product_id))];
  const {data:productRows,error:productError}=productIds.length?await supabase.from("products").select("id,store_id,category_id,name,price,currency,is_active,is_archived,sale_mode,minimum_preparation_days,discount_type,discount_value,discount_starts_at,discount_ends_at").in("id",productIds).eq("is_active",true).eq("is_archived",false):{data:[],error:null};
  if(productError)throw productError;
  const productList=productRows||[],storeIds=[...new Set(productList.map(p=>p.store_id))],categoryIds=[...new Set(productList.map(p=>p.category_id).filter(Boolean))];
  const [storeResult,settingsResult,categoryResult]=await Promise.all([
   storeIds.length?supabase.from("stores").select("id,name,slug,is_active").in("id",storeIds):Promise.resolve({data:[],error:null}),
   storeIds.length?supabase.from("store_settings").select("store_id,settings").in("store_id",storeIds):Promise.resolve({data:[],error:null}),
   categoryIds.length?supabase.from("categories").select("id,sale_mode,minimum_preparation_days").in("id",categoryIds):Promise.resolve({data:[],error:null})
  ]);
  if(storeResult.error)throw storeResult.error;if(settingsResult.error)throw settingsResult.error;if(categoryResult.error)throw categoryResult.error;
  const variantById=new Map(variantRows.map(v=>[v.id,v])),productById=new Map(productList.map(p=>[p.id,p])),storeById=new Map((storeResult.data||[]).map(s=>[s.id,s])),settingsByStore=new Map((settingsResult.data||[]).map(s=>[s.store_id,s.settings||{}])),categoryById=new Map((categoryResult.data||[]).map(c=>[c.id,c]));
  let restored=0,removed=0;
  for(const entry of unique){
   const v=variantById.get(entry.variant_id),product=v&&productById.get(v.product_id),store=product&&storeById.get(product.store_id),quantity=Math.floor(Number(entry.quantity));
   const settings=settingsByStore.get(product?.store_id)||{},category=categoryById.get(product?.category_id)||{};
   const mode=product?.sale_mode||category.sale_mode||settings.sale_mode||'stock',prep=Number(product?.minimum_preparation_days??category.minimum_preparation_days??settings.minimum_preparation_days??0);
   if(!product||!v||mode==='showcase'||!Number.isFinite(quantity)||quantity<1||(mode==='stock'&&Number(v.stock)<1)){removed++;continue;}
   const available=mode==='stock'?Math.min(quantity,Number(v.stock)):Math.min(quantity,99),pInfo=pricing(product,v),key=product.id+":"+v.id;
   cart.set(key,{key,variant_id:v.id,product_id:product.id,store_id:product.store_id,store_name:store?.name||entry.store_name||"Tienda",store_slug:store?.slug||entry.store_slug||null,name:product.name,price:Number(pInfo.final),originalPrice:Number(pInfo.original),discounted:pInfo.active,currency:settings.currency_code||product.currency||"NIO",attributes:attrs(v),quantity:available,stock:Number(v.stock),sale_mode:mode,minimum_preparation_days:prep});
   restored+=available;if(available<quantity)removed++;
  }
  legacyKeysToRemove.forEach(key=>localStorage.removeItem(key));saveCartDraft();
  if(restored)showCartToast("Recuperamos "+restored+" unidad"+(restored===1?"":"es")+" de tu carrito global.");
  if(removed)console.info("Se ajustaron artículos globales que ya no están disponibles o superaban el inventario.");
 }catch(e){cartRestoreFailed=true;console.warn("No se pudo recuperar el carrito global; se conservará el borrador local:",e)}
}
function clearSavedCart(){
 if(!cart.size)return;
 if(!confirm("¿Vaciar todos los productos del carrito?"))return;
 cart.clear();saveCartDraft();renderCart();showCartToast("Tu carrito está vacío.");
 document.querySelectorAll(".product-added-badge,.product-added-note").forEach(el=>el.remove());
 document.querySelectorAll(".quick-view-info .product-added-confirmation").forEach(el=>el.remove());
 document.querySelectorAll("[data-modal-add]").forEach(button=>{button.textContent="Agregar al carrito";button.classList.remove("is-added")});
}
const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=(n,c="NIO")=>{try{return new Intl.NumberFormat("es-NI",{style:"currency",currency:c||"NIO"}).format(Number(n||0))}catch{return `C$ ${Number(n||0).toFixed(2)}`}};
const attrs=v=>v?.attributes&&typeof v.attributes==="object"?v.attributes:{};
const url=p=>{const value=String(p||"").trim();const prefix="https://lljlmyshxijzuzyzafxa.supabase.co/storage/v1/object/public/product-images/";if(value.startsWith(prefix))return value;if(!value||/^https?:/i.test(value))return "";return supabase.storage.from("product-images").getPublicUrl(value).data?.publicUrl||"";};
const isColorAttribute=k=>["color","colores"].includes(norm(k));
// Unifica nombres equivalentes: Color, Colores y variantes con acentos/mayúsculas.
const canonicalAttribute=k=>{
 const key=norm(k);
 return ["color","colores","colore"].includes(key)?"color":key;
};
const sameAttributeValue=(a,b)=>norm(a)===norm(b);
function rulesMatchSelection(rules,selected){
 return Object.entries(rules||{}).every(([ruleKey,ruleValue])=>{
  const selectedEntry=Object.entries(selected||{}).find(([selectedKey])=>canonicalAttribute(selectedKey)===canonicalAttribute(ruleKey));
  return Boolean(selectedEntry)&&sameAttributeValue(selectedEntry[1],ruleValue);
 });
}
function preferredImage(images){
 return [...images].sort((a,b)=>(Number(Boolean(b.is_primary))-Number(Boolean(a.is_primary)))||((Number(a.sort_order)||0)-(Number(b.sort_order)||0)))[0]||null;
}
function keys(p){return [...new Set(p.variants.flatMap(v=>Object.keys(attrs(v)).filter(k=>!k.startsWith("_"))))].sort((a,b)=>(isColorAttribute(a)?-1:0)-(isColorAttribute(b)?-1:0)||a.localeCompare(b,"es"))}
function chosen(p){if(!selection.has(p.id)){const v=p.variants.find(x=>Number(x.stock)>0)||p.variants[0];selection.set(p.id,{...attrs(v)})}return selection.get(p.id)}
function matches(v,s,skip=null,value=null){return Object.entries(s).every(([k,x])=>k===skip||String(attrs(v)[k]??"")===String(x??""))&&(skip===null||String(attrs(v)[skip]??"")===String(value??""))}
function variant(p){const s=chosen(p),ks=keys(p);return p.variants.find(v=>ks.every(k=>String(attrs(v)[k]??"")===String(s[k]??"")))||(ks.length===0?p.variants[0]:null)}
function img(p,v){
 const selected=attrs(v)||{};
 const color=Object.entries(selected).find(([k])=>isColorAttribute(k));
 const legacyColor=color&&p.colors.find(x=>sameAttributeValue(x.name,color[1]));

 // Primero limita la búsqueda a la variante y al color seleccionados.
 // Las imágenes generales siguen disponibles como respaldo, pero no pueden
 // desplazar una imagen asignada específicamente a la variante.
 const scoped=p.images.filter(image=>{
  if(image.variant_id&&image.variant_id!==v?.id)return false;
  if(image.color_id&&image.color_id!==legacyColor?.id)return false;
  return true;
 });

 const variantScoped=v?scoped.filter(image=>image.variant_id===v.id):[];
 const candidates=variantScoped.length?variantScoped:scoped;

 // Dentro del ámbito correcto, los atributos visuales ayudan a elegir
 // la imagen, pero nunca deben mezclar imágenes de otra variante.
 const mapped=candidates.filter(image=>{
  const rules=image.attributeValues||{};
  return Object.keys(rules).length>0&&rulesMatchSelection(rules,selected);
 }).sort((a,b)=>(Number(Boolean(b.is_primary))-Number(Boolean(a.is_primary)))||
  (Object.keys(b.attributeValues||{}).length-Object.keys(a.attributeValues||{}).length)||
  ((Number(a.sort_order)||0)-(Number(b.sort_order)||0)));

 if(mapped.length)return mapped[0];

 // Si no hay coincidencia por atributos, usa la galería específica
 // de la variante; si no existe, la del color y finalmente la general.
 return preferredImage(candidates);
}
function galleryImages(p,v){
 const selected=attrs(v)||{}, color=Object.entries(selected).find(([k])=>isColorAttribute(k));
 const legacyColor=color&&p.colors.find(x=>sameAttributeValue(x.name,color[1]));
 const relevant=p.images.filter(image=>{
  const rules=image.attributeValues||{};
  if(!rulesMatchSelection(rules,selected))return false;
  if(image.variant_id&&image.variant_id!==v?.id)return false;
  if(image.color_id&&image.color_id!==legacyColor?.id)return false;
  return true;
 }).sort((a,b)=>(Number(Boolean(b.is_primary))-Number(Boolean(a.is_primary)))||((Number(a.sort_order)||0)-(Number(b.sort_order)||0)));
 const chosenImage=img(p,v);
 if(chosenImage){const index=relevant.findIndex(x=>x.id===chosenImage.id);if(index>0)relevant.unshift(...relevant.splice(index,1));else if(index<0)relevant.unshift(chosenImage);}
 const seen=new Set();return relevant.filter(x=>{const key=x.id||x.image_path;if(seen.has(key))return false;seen.add(key);return true;});
}
function basePrice(p,v){return Number(v?.price_override??p.price??0)}
function discountActive(d){if(!d?.discount_type||!(Number(d.discount_value)>0))return false;const now=Date.now(),start=d.discount_starts_at?new Date(d.discount_starts_at).getTime():-Infinity,end=d.discount_ends_at?new Date(d.discount_ends_at).getTime():Infinity;return now>=start&&now<end}
function pricing(p,v){const original=basePrice(p,v);let d=p;if(v?.discount_mode==='none')d=null;else if(v?.discount_mode==='override')d=v;const active=discountActive(d);let final=original;if(active){const raw=d.discount_type==='percent'?original*(1-Number(d.discount_value)/100):original-Number(d.discount_value);final=Math.max(0,Math.min(original,raw))}return {original,final,active:active&&final<original,percent:original>0?Math.round((original-final)/original*100):0}}
function price(p,v){return pricing(p,v).final}
function priceMarkup(p,v){const x=pricing(p,v);return x.active?`<span class="price-before">${money(x.original,currencyOf(p))}</span><strong class="price-current">${money(x.final,currencyOf(p))}</strong><span class="discount-badge">-${x.percent}%</span>`:`<strong class="price-current">${money(x.final,currencyOf(p))}</strong>`}
function currencyOf(p){return catalogSettings.currency_code||p.currency||"NIO"}
function applyCatalogSettings(){
 const root=document.documentElement;
 const validColor=value=>/^#[0-9a-f]{6}$/i.test(String(value||""));
 const theme={"--accent":validColor(catalogSettings.accent_color)?catalogSettings.accent_color:"#64748b","--accent-dark":validColor(catalogSettings.accent_dark_color)?catalogSettings.accent_dark_color:"#475569","--accent-soft":validColor(catalogSettings.accent_soft_color)?catalogSettings.accent_soft_color:"#e2e8f0","--page":validColor(catalogSettings.page_color)?catalogSettings.page_color:"#f8fafc","--ink":validColor(catalogSettings.text_color)?catalogSettings.text_color:"#1e293b","--muted":validColor(catalogSettings.muted_color)?catalogSettings.muted_color:"#64748b","--surface":validColor(catalogSettings.surface_color)?catalogSettings.surface_color:"#ffffff","--border":validColor(catalogSettings.border_color)?catalogSettings.border_color:"#e2e8f0","--catalog-header-color":validColor(catalogSettings.header_color)?catalogSettings.header_color:"#e2e8f0","--catalog-header-ink":validColor(catalogSettings.header_text_color)?catalogSettings.header_text_color:"#334155","--catalog-button-ink":validColor(catalogSettings.button_text_color)?catalogSettings.button_text_color:"#ffffff"};
 Object.entries(theme).forEach(([key,value])=>root.style.setProperty(key,value));
  const browserThemeColor=document.querySelector('meta[name="theme-color"]');if(browserThemeColor)browserThemeColor.setAttribute("content",theme["--catalog-header-color"]);
 const font=catalogSettings.font_family==="classic"?["Georgia,serif","Georgia,serif"]:catalogSettings.font_family==="elegant"?["'DM Sans',Arial,sans-serif","'Playfair Display',Georgia,serif"]:["'DM Sans',Arial,sans-serif","'DM Sans',Arial,sans-serif"];
 root.style.setProperty("--catalog-font",font[0]);root.style.setProperty("--catalog-heading-font",font[1]);
 const header=document.querySelector(".site-header");
 const bannerPath=typeof catalogSettings.banner_path==="string"?catalogSettings.banner_path.trim():"";
 const bannerUrl=bannerPath?url(bannerPath):"";
 const bannerEnabled=typeof catalogSettings.banner_enabled==="boolean"?catalogSettings.banner_enabled:Boolean(bannerPath);
 const backgroundPath=typeof catalogSettings.background_path==="string"?catalogSettings.background_path.trim():"";
 const backgroundUrl=backgroundPath?url(backgroundPath):"";
 const backgroundEnabled=typeof catalogSettings.background_enabled==="boolean"?catalogSettings.background_enabled:Boolean(backgroundPath);
 const visibility=[
  [".store-switcher","show_store_switcher"],
  [".search-wrap","show_product_search"],
  ["#categoryNav","show_category_filters"],
  ["#productCount","show_product_count"],
  ["#productsContainer","show_products"],
  [".cart","show_cart"],
  ["#orderTracking","show_order_tracking"],
  [".site-footer","show_footer"]
 ];
 visibility.forEach(([selector,key])=>{const element=document.querySelector(selector);if(element)element.hidden=catalogSettings[key]===false;});
 if(orderTrackingOnly){const tracking=document.querySelector("#orderTracking");if(tracking)tracking.hidden=false;}
 const overlay=Math.max(0,Math.min(0.85,Number(catalogSettings.background_overlay??35)/100));
 if(header){
  header.classList.toggle("has-banner",Boolean(bannerEnabled&&bannerUrl));
  header.style.backgroundImage=bannerEnabled&&bannerUrl?'linear-gradient(0deg,rgba(40,20,30,.04),rgba(40,20,30,.04)),url("'+bannerUrl+'")':"none";
  header.style.backgroundColor="var(--accent-soft)";
  header.setAttribute("aria-label",bannerEnabled&&bannerUrl?"Portada de colección":"Navegación del catálogo");
 }
 if(backgroundEnabled&&backgroundUrl){
  document.body.style.backgroundImage='linear-gradient(rgba(255,255,255,'+overlay+'),rgba(255,255,255,'+overlay+')),url("'+backgroundUrl+'")';
  document.body.style.backgroundAttachment="fixed";
  document.body.style.backgroundSize="cover";
  document.body.style.backgroundPosition="center";
  document.body.style.backgroundRepeat="no-repeat";
  document.body.classList.add("has-catalog-background");
 }else{
  document.body.style.backgroundImage="none";
  document.body.style.backgroundColor="var(--page)";
  document.body.style.backgroundAttachment="";
  document.body.classList.remove("has-catalog-background");
 }
 renderContactElements();
}
function safeExternalUrl(value){
 try{const parsed=new URL(String(value||"").trim());return parsed.protocol==="https:"?parsed.href:"";}catch{return "";}
}
function whatsappDigits(){return String(catalogSettings.whatsapp_number||"").replace(/\D/g,"");}
function renderContactElements(){
 const footer=document.querySelector(".site-footer");
 const brand=String(catalogSettings.brand_name||publicBusinessContext?.businessName||"Tienda").trim()||"Tienda";
 const socials=[
  ["Instagram",safeExternalUrl(catalogSettings.instagram_url),"instagram"],
  ["Facebook",safeExternalUrl(catalogSettings.facebook_url),"facebook"]
 ].filter(([,href])=>href);
 const digits=whatsappDigits();
 const hasOwnContact=socials.length>0||Boolean(digits);
 const footerEnabled=catalogSettings.show_footer!==false;
 if(footer){
  footer.hidden=!footerEnabled||!hasOwnContact;
  if(!footer.hidden){
   const socialMarkup=socials.map(([label,href,kind])=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="Visitar ${label}"><span class="footer-social-icon ${kind}" aria-hidden="true">${kind==="instagram"?"◎":"f"}</span>${label}</a>`).join("");
   footer.innerHTML=`<div class="footer-inner"><a class="footer-brand" href="../">${esc(brand)}</a>${socialMarkup?'<div class="footer-socials" aria-label="Redes sociales">'+socialMarkup+'</div>':""}<small>© ${new Date().getFullYear()} ${esc(brand)}. Todos los derechos reservados.</small></div>`;
  }else{
   footer.replaceChildren();
  }
 }
 let contact=document.getElementById("catalogWhatsappContact");
 if(digits&&catalogSettings.show_whatsapp_contact!==false){
  if(!contact){contact=document.createElement("a");contact.id="catalogWhatsappContact";contact.className="catalog-whatsapp-contact";contact.target="_blank";contact.rel="noopener noreferrer";contact.setAttribute("aria-label","Contactar por WhatsApp");contact.innerHTML='<span class="catalog-whatsapp-mark" aria-hidden="true">✆</span><span>WhatsApp</span>';document.body.append(contact);}
  contact.href=`https://wa.me/${digits}`;
 }else if(contact){contact.remove();}
}
function renderCategories(){ const allLabel=catalogPageTemplate==="restaurant"?"Toda la carta":"Todos";$("categoryNav").innerHTML=[`<button class="category-btn ${activeCategory==="all"?"active":""}" data-category="all">${allLabel}</button>`,...categories.map(c=>`<button class="category-btn ${activeCategory===c.id?"active":""}" data-category="${esc(c.id)}">${esc(c.name)}</button>`)].join("");$("categoryNav").querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.category;renderCategories();renderProducts()})}
function options(p,k,s){const vals=[...new Set(p.variants.map(v=>attrs(v)[k]).filter(x=>x!=null).map(String))],color=isColorAttribute(k),colors=new Map(p.colors.map(c=>[norm(c.name),c]));return `<div class="variant-group"><span class="variant-label">${esc(k)}</span><div class="${color?"color-options":"value-options"}">${vals.map(val=>{const ok=p.variants.some(v=>Number(v.stock)>0&&matches(v,s,k,val)),sel=String(s[k]??"")===val,c=colors.get(norm(val));return `<button type="button" class="${color?"color-option":"value-option"} ${sel?"selected":""} ${ok?"":"sold-out"}" data-attr="${esc(k)}" data-val="${esc(val)}" ${color?`style="--swatch:${esc(c?.hex_code||"#b9a5aa")}" title="${esc(val+(ok?"":" · AGOTADO"))}"`:""}>${color?'<span class="swatch"></span><span class="sr-only">'+esc(val)+(ok?'':' · AGOTADO')+'</span>':esc(val)+(ok?"":' <small class="variant-stock-soldout">AGOTADO</small>')}</button>`}).join("")}</div></div>`}
function catalogCover(p){
 // Portada independiente de las galerías por color y variante.
 return p.images.find(image=>image.is_catalog_cover===true)||
  p.images.find(image=>!image.variant_id&&!image.color_id&&image.is_primary)||
  p.images.find(image=>!image.variant_id&&!image.color_id)||
  [...p.images].sort((a,b)=>(Number(a.sort_order)||0)-(Number(b.sort_order)||0))[0]||null;
}
// @omnira-industry: dynamic-business-industry
// @omnira-flow: catalog,showcase
// @omnira-capability: product_listing,appointment_cta
function card(p){const v=variant(p),stock=Number(v?.stock||0),made=p.saleMode==='made_to_order',off=!v||(!made&&stock<=0),im=catalogCover(p);if(catalogPresentationMode==="showcase")return '<article class="product-card showcase-card showcase-appointment-card" data-pid="'+esc(p.id)+'"><button type="button" class="product-card-open showcase-image-open" data-open="'+esc(p.id)+'" aria-label="Ver fotografías de '+esc(p.name)+'"><div class="product-image-wrap">'+(im?'<img class="product-image" src="'+esc(url(im.image_path))+'" alt="'+esc(p.name)+'" loading="lazy">':'<div class="image-placeholder">Imagen próximamente</div>')+'</div><div class="product-content"><p class="product-category">'+esc(p.category?.name||"Diseño")+'</p><h2>'+esc(p.name)+'</h2><span class="quick-view-hint">Ver fotografías</span></div></button><button type="button" class="showcase-appointment-button" data-appointment-product="'+esc(p.id)+'">Agendar cita para este diseño</button></article>';if(p.saleMode==='showcase')return '<article class="product-card showcase-card" data-pid="'+esc(p.id)+'"><button type="button" class="product-card-open" data-open="'+esc(p.id)+'" aria-label="Ver galería de '+esc(p.name)+'"><div class="product-image-wrap">'+(im?'<img class="product-image" src="'+esc(url(im.image_path))+'" alt="'+esc(p.name)+'" loading="lazy">':'<div class="image-placeholder">Imagen próximamente</div>')+'</div><div class="product-content"><p class="product-category">Galería</p><h2>'+esc(p.name)+'</h2>'+(catalogSettings.show_descriptions&&p.description?'<p class="showcase-description">'+esc(p.description)+'</p>':'')+'<span class="quick-view-hint">Ver galería</span></div></button></article>';return `<article class="product-card ${off?"is-unavailable":""}" data-pid="${esc(p.id)}"><button type="button" class="product-card-open" data-open="${esc(p.id)}" aria-label="Ver detalles de ${esc(p.name)}"><div class="product-image-wrap">${im?`<img class="product-image" src="${esc(url(im.image_path))}" alt="${esc(p.name)}" loading="lazy">`:'<div class="image-placeholder">Imagen próximamente</div>'}</div><div class="product-content"><p class="product-category">${esc(p.category?.name||"")}</p><h2>${esc(p.name)}</h2>${p.saleMode!=='showcase'&&catalogSettings.show_prices?`<div class="product-price">${priceMarkup(p,v)}</div>`:""}${p.saleMode!=='showcase'&&catalogSettings.show_stock?`<div class="availability">${made?'<span class="stock-note">Por encargo · preparación desde '+p.minimumPreparationDays+' día(s)</span>':off?'<span class="stock-badge">AGOTADO</span>':`<span class="stock-note">${stock} disponible${stock===1?"":"s"}</span>`}</div>`:""}<span class="quick-view-hint">Ver detalles y opciones</span></div></button></article>`}
function ensureImageLightboxStyles(){
 if(document.getElementById("catalogImageLightboxStyles"))return;
 const style=document.createElement("style");style.id="catalogImageLightboxStyles";
 style.textContent=`.catalog-image-lightbox{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(18,12,16,.92);backdrop-filter:blur(5px);touch-action:pan-x pan-y pinch-zoom}.catalog-image-lightbox[hidden]{display:none}.catalog-image-lightbox{overflow:auto}.catalog-image-lightbox-image{display:block;max-width:96vw;max-height:92vh;width:auto;height:auto;object-fit:contain;cursor:zoom-in;touch-action:pinch-zoom;-webkit-user-select:none;user-select:none}.catalog-image-lightbox-image.is-zoomed{max-width:none;max-height:none;zoom:1.6;cursor:zoom-out}.catalog-image-lightbox-close{position:absolute;top:14px;right:16px;z-index:2;width:44px;height:44px;border:1px solid rgba(255,255,255,.35);border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-size:30px;line-height:1;cursor:pointer;display:grid;place-items:center}.catalog-image-lightbox-close:focus-visible{outline:3px solid #fff;outline-offset:3px}.catalog-image-lightbox-caption{position:absolute;left:16px;right:16px;bottom:12px;text-align:center;color:rgba(255,255,255,.8);font:13px/1.4 system-ui,sans-serif;pointer-events:none}.quick-view-main-image{cursor:zoom-in}.catalog-image-lightbox-open{overflow:hidden!important}`;
 document.head.appendChild(style);
}
function openCatalogImageLightbox(src,alt){
 if(!src)return;
 ensureImageLightboxStyles();
 document.getElementById("catalogImageLightbox")?.remove();
 const overlay=document.createElement("div");overlay.id="catalogImageLightbox";overlay.className="catalog-image-lightbox";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","Vista ampliada de imagen");
 overlay.innerHTML='<button type="button" class="catalog-image-lightbox-close" aria-label="Cerrar imagen ampliada">×</button><img class="catalog-image-lightbox-image" alt=""><p class="catalog-image-lightbox-caption">Toca fuera de la imagen o presiona Esc para cerrar. Puedes ampliar con los dedos en celular.</p>';
 const image=overlay.querySelector("img");image.src=src;image.alt=alt||"Imagen ampliada del producto";
 const close=()=>{overlay.remove();document.body.classList.remove("catalog-image-lightbox-open");};
 image.addEventListener("click",()=>image.classList.toggle("is-zoomed"));
 overlay.querySelector("button").addEventListener("click",close);
 overlay.addEventListener("click",event=>{if(event.target===overlay)close();});
 document.body.appendChild(overlay);document.body.classList.add("catalog-image-lightbox-open");overlay.querySelector("button").focus();
}
function renderQuickView(id){
 const p=products.find(x=>x.id===id);if(!p)return;quickViewProductId=id;
 const s=chosen(p),v=variant(p),stock=Number(v?.stock||0),made=p.saleMode==='made_to_order',off=!v||(!made&&stock<=0),images=galleryImages(p,v),im=images[Math.min(quickViewImageIndex,images.length-1)]||images[0],details=p.details&&typeof p.details==="object"?Object.entries(p.details).filter(([k,val])=>k!=="_variant_descriptions"&&String(k).trim()&&String(val??"").trim()):[],variantDescriptions=Array.isArray(p.details?._variant_descriptions)?p.details._variant_descriptions:[],matchedDescription=variantDescriptions.find(rule=>rule&&rule.attribute&&rule.value&&String(rule.description||"").trim()&&rulesMatchSelection({[rule.attribute]:rule.value},s)),activeDescription=String(matchedDescription?.description??p.description??"").trim();
 if(!images.length)quickViewImageIndex=0;else if(quickViewImageIndex>=images.length)quickViewImageIndex=0;
 const activeImage=images[quickViewImageIndex]||images[0];const selectedColor=Object.entries(s).find(([key])=>isColorAttribute(key));
 const modal=$("quickViewModal"),body=$("quickViewBody");
 body.innerHTML=`<div class="quick-view-layout"><div class="quick-view-gallery"><div class="quick-view-media">${activeImage?`<img class="quick-view-main-image" src="${esc(url(activeImage.image_path))}" alt="${esc(p.name)}">`:'<div class="image-placeholder">Imagen próximamente</div>'}${images.length>1?`<button type="button" class="gallery-arrow gallery-prev" data-gallery-prev aria-label="Imagen anterior">‹</button><button type="button" class="gallery-arrow gallery-next" data-gallery-next aria-label="Imagen siguiente">›</button>`:""}</div>${images.length>1?`<div class="quick-view-thumbnails">${images.map((image,index)=>`<button type="button" class="quick-view-thumb ${index===quickViewImageIndex?"active":""}" data-gallery-index="${index}" aria-label="Ver imagen ${index+1}"><img src="${esc(url(image.image_path))}" alt=""></button>`).join("")}</div><p class="gallery-counter">${quickViewImageIndex+1} de ${images.length} imágenes</p>`:""}</div><div class="quick-view-info"><p class="product-category">${esc(p.category?.name||"")}</p><h2>${esc(p.name)}</h2>${p.saleMode!=='showcase'&&catalogSettings.show_prices?`<div class="product-price">${priceMarkup(p,v)}</div>`:""}${catalogSettings.show_descriptions?`${activeDescription?`<section class="quick-view-description"><h3>Descripción</h3><p>${esc(activeDescription)}</p></section>`:""}${details.map(([k,val])=>`<section class="quick-view-detail"><h3>${esc(k)}</h3><p>${esc(val)}</p></section>`).join("")}`:""}${p.saleMode!=='showcase'?`<div class="quick-view-variants">${keys(p).map(k=>options(p,k,s)).join("")}</div>`:''}${selectedColor?`<p class="selected-color-label">Color seleccionado: <strong>${esc(selectedColor[1])}</strong></p>`:""}${catalogSettings.show_stock?`<div class="availability">${made?'<span class="stock-note">Disponible por encargo · '+p.minimumPreparationDays+' día(s) mínimo</span>':off?'<span class="stock-badge">AGOTADO</span>':`<span class="stock-note">${stock} disponible${stock===1?"":"s"}</span>`}</div>`:""}${p.saleMode==='showcase'?'<p class="showcase-only-note">Este artículo se muestra únicamente como referencia visual. No está disponible para compra ni genera pedidos.</p>':`<button class="add-button" data-modal-add="${esc(p.id)}" ${off?"disabled":""}>${off?"No disponible":made?"Pedir por encargo":"Agregar al carrito"}</button>`}</div></div>`;
 if(p.saleMode==='showcase'){
  const showcaseImage=activeImage?'<img class="quick-view-main-image" src="'+esc(url(activeImage.image_path))+'" alt="'+esc(p.name)+'">':'<div class="image-placeholder">Imagen próximamente</div>';
  const showcaseArrows=images.length>1?'<button type="button" class="gallery-arrow gallery-prev" data-gallery-prev aria-label="Imagen anterior">‹</button><button type="button" class="gallery-arrow gallery-next" data-gallery-next aria-label="Imagen siguiente">›</button>':'';
  const showcaseThumbs=images.length>1?'<div class="quick-view-thumbnails">'+images.map((image,index)=>'<button type="button" class="quick-view-thumb '+(index===quickViewImageIndex?'active':'')+'" data-gallery-index="'+index+'" aria-label="Ver imagen '+(index+1)+'"><img src="'+esc(url(image.image_path))+'" alt=""></button>').join('')+'</div><p class="gallery-counter">'+(quickViewImageIndex+1)+' de '+images.length+' imágenes</p>':'';
  body.innerHTML='<div class="quick-view-layout showcase-quick-view"><div class="quick-view-gallery"><div class="quick-view-media">'+showcaseImage+showcaseArrows+'</div>'+showcaseThumbs+'</div><div class="quick-view-info showcase-quick-view-info"><span class="showcase-view-kicker">PORTAFOLIO</span><h2>'+esc(p.name)+'</h2><button type="button" class="showcase-appointment-button" data-appointment-design="'+esc(p.id)+'">Agendar cita para este diseño</button></div></div>';
 }

 // Galería ampliada vertical para leer imágenes informativas completas.
 const mainGalleryImage=body.querySelector(".quick-view-main-image");
 if(mainGalleryImage){
  mainGalleryImage.style.cursor="zoom-in";
  mainGalleryImage.title="Toca para ver todas las imágenes en tamaño ampliado";
  mainGalleryImage.setAttribute("tabindex","0");mainGalleryImage.setAttribute("role","button");mainGalleryImage.setAttribute("aria-label","Abrir galería vertical de imágenes");
  mainGalleryImage.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();mainGalleryImage.click();}});
  mainGalleryImage.addEventListener("click",()=>{
   let galleryStyle=document.getElementById("product-image-stack-style");
   if(!galleryStyle){
    galleryStyle=document.createElement("style");galleryStyle.id="product-image-stack-style";
    galleryStyle.textContent=`.product-image-stack{position:fixed;inset:0;z-index:10050;background:#fff;color:#352b31;display:flex;flex-direction:column}.product-image-stack-head{position:absolute;top:0;left:0;right:0;z-index:2;display:flex;align-items:center;gap:12px;padding:12px 18px;background:rgba(255,255,255,.94);border-bottom:1px solid #eadde1;backdrop-filter:blur(10px)}.product-image-stack-title{flex:1;min-width:0;font:600 14px/1.35 system-ui,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.product-image-stack-counter{font:12px system-ui,sans-serif;color:#846f78;white-space:nowrap}.product-image-stack-close{border:1px solid #eadde1;background:#fff;border-radius:999px;width:42px;height:42px;font:26px/1 system-ui,sans-serif;color:#765361;cursor:pointer;flex-shrink:0}.product-image-stack-scroll{height:100%;overflow-y:auto;overscroll-behavior:contain;scroll-snap-type:y proximity;padding:64px 16px 24px;box-sizing:border-box}.product-image-stack-slide{min-height:calc(100svh - 88px);display:flex;align-items:center;justify-content:center;scroll-snap-align:start;padding:12px 0 24px;box-sizing:border-box}.product-image-stack-slide img{display:block;width:auto;height:auto;max-width:min(100%,1200px);max-height:none;object-fit:contain}.product-image-stack-hint{position:absolute;bottom:10px;left:0;right:0;text-align:center;font:12px system-ui,sans-serif;color:#846f78;pointer-events:none}@media(max-width:700px){.product-image-stack-head{padding:10px 12px}.product-image-stack-scroll{padding:60px 0 12px}.product-image-stack-slide{min-height:calc(100svh - 72px);padding:8px 0 16px}.product-image-stack-slide img{width:100%;max-width:100%}.product-image-stack-hint{display:none}}`;
    document.head.appendChild(galleryStyle);
   }
   const overlay=document.createElement("div");overlay.className="product-image-stack";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","Galería ampliada de imágenes");
   overlay.innerHTML=`<div class="product-image-stack-head"><span class="product-image-stack-title">${esc(p.name)}</span><span class="product-image-stack-counter" data-stack-counter>${quickViewImageIndex+1} / ${images.length}</span><button type="button" class="product-image-stack-close" aria-label="Cerrar galería">×</button></div><div class="product-image-stack-scroll" data-stack-scroll>${images.map((image,index)=>`<section class="product-image-stack-slide" data-stack-slide="${index}"><img src="${esc(url(image.image_path))}" alt="${esc(p.name)} - imagen ${index+1}" loading="${index>quickViewImageIndex?"lazy":"eager"}"></section>`).join("")}</div><div class="product-image-stack-hint">Desliza hacia arriba o abajo para recorrer las imágenes</div>`;
   const closeStack=()=>{overlay.remove();document.removeEventListener("keydown",stackKeydown);};
   const stackKeydown=event=>{if(event.key==="Escape")closeStack();};
   overlay.querySelector(".product-image-stack-close").addEventListener("click",closeStack);
   overlay.addEventListener("click",event=>{if(event.target===overlay)closeStack();});
   document.body.appendChild(overlay);document.addEventListener("keydown",stackKeydown);
   const stackScroll=overlay.querySelector("[data-stack-scroll]"),stackSlides=[...overlay.querySelectorAll("[data-stack-slide]")];
   stackSlides[quickViewImageIndex]?.scrollIntoView({block:"start"});
   if("IntersectionObserver" in window){
    const stackObserver=new IntersectionObserver(entries=>{const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];if(visible)overlay.querySelector("[data-stack-counter]").textContent=(Number(visible.target.dataset.stackSlide)+1)+" / "+images.length;},{root:stackScroll,threshold:[.15,.4,.7]});
    stackSlides.forEach(slide=>stackObserver.observe(slide));
   }
  });
 }

 if(!quickViewHistoryOpen){history.pushState({...history.state,conceptQuickView:true},"",location.href);quickViewHistoryOpen=true;}modal.classList.add("open");modal.setAttribute("aria-hidden","false");document.body.classList.add("modal-open");
 body.querySelectorAll("[data-attr]").forEach(b=>b.onclick=()=>{chosen(p)[b.dataset.attr]=b.dataset.val;quickViewImageIndex=0;renderQuickView(id)});
 body.querySelectorAll("[data-gallery-index]").forEach(b=>b.onclick=()=>{quickViewImageIndex=Number(b.dataset.galleryIndex);renderQuickView(id)});
 body.querySelector("[data-gallery-prev]")?.addEventListener("click",()=>{quickViewImageIndex=(quickViewImageIndex-1+images.length)%images.length;renderQuickView(id)});
 body.querySelector("[data-gallery-next]")?.addEventListener("click",()=>{quickViewImageIndex=(quickViewImageIndex+1)%images.length;renderQuickView(id)});
  // Swipe horizontal en la galería táctil; se conserva el scroll vertical del modal.
  const galleryMedia=body.querySelector(".quick-view-media");
  if(galleryMedia&&images.length>1){
   galleryMedia.style.touchAction="pan-y";
   let swipeStartX=0,swipeStartY=0,swipeDeltaX=0,swipeTracking=false;
   galleryMedia.addEventListener("touchstart",event=>{
    if(event.touches.length!==1){swipeTracking=false;return;}
    swipeStartX=event.touches[0].clientX;swipeStartY=event.touches[0].clientY;
    swipeDeltaX=0;swipeTracking=false;
   },{passive:true});
   galleryMedia.addEventListener("touchmove",event=>{
    if(event.touches.length!==1)return;
    const dx=event.touches[0].clientX-swipeStartX,dy=event.touches[0].clientY-swipeStartY;
    if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.25)swipeTracking=true;
    if(swipeTracking){swipeDeltaX=dx;event.preventDefault();}
   },{passive:false});
   galleryMedia.addEventListener("touchend",()=>{
    if(swipeTracking&&Math.abs(swipeDeltaX)>=45){
     quickViewImageIndex=swipeDeltaX<0?(quickViewImageIndex+1)%images.length:(quickViewImageIndex-1+images.length)%images.length;
     renderQuickView(id);
    }
    swipeTracking=false;swipeDeltaX=0;
   },{passive:true});
   galleryMedia.addEventListener("touchcancel",()=>{swipeTracking=false;swipeDeltaX=0;},{passive:true});
  }
 body.querySelector("[data-modal-add]")?.addEventListener("click",e=>add(id,e.currentTarget));
}

let activeAppointmentProductId=null;
let activeAppointmentSlot=null;
let activeAppointmentService=null;
function localDateValue(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
// @omnira-industry: beauty,salon,barber,wellness,healthcare
// @omnira-flow: appointments
// @omnira-capability: appointment_requests,design_gallery
function renderShowcaseServices(){
 const host=$("showcaseServicesPanel"),listHost=$("showcaseServicesListPublic");
 if(!host||!listHost)return;
 const services=(Array.isArray(catalogSettings.services)?catalogSettings.services:[])
  .filter(service=>service&&service.active!==false&&String(service.name||"").trim());
 host.hidden=!services.length;
 if(!services.length){listHost.innerHTML="";return;}
 const groups=new Map();
 services.forEach(service=>{
  const defaultCategory={"nails-acrylic":"Acrílicos","blinder-gel":"Manicure","polygel":"Acrílicos","hybrid-gel-polygel":"Acrílicos","basic-pedicure":"Pedicure","pedicure-extensions":"Pedicure"}[service.id]||"Servicios";const savedCategory=String(service.category||"").trim();const category=!savedCategory||savedCategory==="Servicios"?defaultCategory:savedCategory;
  if(!groups.has(category))groups.set(category,[]);
  groups.get(category).push(service);
 });
 const canBook=publicBusinessContext?.capabilities?.includes("appointments");
 listHost.innerHTML='<div class="showcase-section-heading"><span>SERVICIOS</span><h2>Servicios y precios</h2><p>Conoce los tratamientos disponibles y agenda tu espacio.</p></div>'+[...groups.entries()].map(([category,items])=>`
  <section class="showcase-service-group">
   <header><span>NUESTROS SERVICIOS</span><h2>${esc(category)}</h2></header>
   <div class="showcase-service-grid">
    ${items.map(service=>{
      const duration=Number(service.duration_minutes)||0,price=Number(service.price)||0;
      const durationLabel=duration>0?(duration>=60?(duration/60).toLocaleString("es-NI")+" h":duration+" min"):"Duración por configurar";
      const action=canBook&&price>0
        ? `<button type="button" class="showcase-appointment-button" data-appointment-service="${esc(service.id)}">Reservar servicio</button>`
        : `<span class="showcase-service-contact">${price>0?"Consultar":"Precio por configurar"}</span>`;
      return `<article class="showcase-service-card">
       <div class="showcase-service-card-copy">
        <h3>${esc(service.name)}</h3>
        ${service.description?`<p>${esc(service.description)}</p>`:""}
        <small>${durationLabel}</small>
       </div>
       <div class="showcase-service-card-action">
        <strong>${price>0?money(price,catalogSettings.currency_code||"NIO"):"Precio pendiente"}</strong>${action}
       </div>
      </article>`;
    }).join("")}
   </div>
  </section>`).join("");
 listHost.querySelectorAll("[data-appointment-service]").forEach(button=>{
  button.addEventListener("click",()=>openAppointmentForm(button.dataset.appointmentService));
 });
}
function renderAppointmentServiceChoices(selectedId=null){
 const services=(Array.isArray(catalogSettings.services)?catalogSettings.services:[])
  .filter(service=>service&&service.active!==false&&String(service.name||"").trim()&&Number(service.price)>0);
 const host=$("appointmentServices");
 host.innerHTML=services.length
  ?services.map(service=>'<button type="button" class="appointment-service-choice '+(service.id===selectedId?'selected':'')+'" data-appointment-service="'+esc(service.id)+'" aria-pressed="'+(service.id===selectedId?'true':'false')+'"><strong>'+esc(service.name)+'</strong><span>'+money(service.price,catalogSettings.currency_code||"NIO")+'</span><i class="appointment-service-check" aria-hidden="true">✓</i></button>').join("")
  :'<p class="appointment-slot-hint">Este negocio todavía no ha configurado los precios y las duraciones de sus servicios. Contacta directamente al negocio.</p>';
 return services;
}
function selectAppointmentService(serviceKey){
 const service=(Array.isArray(catalogSettings.services)?catalogSettings.services:[]).find(item=>item&&item.id===serviceKey&&item.active!==false&&String(item.name||"").trim()&&Number(item.price)>0);
 if(!service)return;
 activeAppointmentService=service;activeAppointmentSlot=null;
 const design=activeAppointmentProductId?products.find(item=>item.id===activeAppointmentProductId):null;
 $("appointmentDesignName").textContent=(design?design.name+" · ":"")+service.name;
 $("appointmentServices").querySelectorAll("[data-appointment-service]").forEach(button=>{
  const selected=button.dataset.appointmentService===service.id;
  button.classList.toggle("selected",selected);button.setAttribute("aria-pressed",String(selected));
 });
 $("appointmentSlots").innerHTML='<p class="appointment-slot-hint">'+($("appointmentDate").value?'Consultando horarios para el servicio seleccionado…':'Selecciona una fecha para consultar espacios.')+'</p>';
 $("appointmentSubmit").disabled=false;$("appointmentSubmit").textContent="Reservar cita";
 $("appointmentMessage").textContent="";
 if($("appointmentDate").value)loadAppointmentSlots();
}
function openAppointmentForDesign(productId){
 const product=products.find(item=>item.id===productId);
 if(!product||!publicBusinessContext?.capabilities?.includes("appointments"))return;
 activeAppointmentProductId=productId;activeAppointmentService=null;activeAppointmentSlot=null;
 $("appointmentForm").reset();$("appointmentDesignName").textContent=product.name;
 $("appointmentMessage").textContent="";
 const bookable=renderAppointmentServiceChoices();
 $("appointmentDate").min=localDateValue();
 $("appointmentSlots").innerHTML='<p class="appointment-slot-hint">Selecciona un servicio y después una fecha para consultar horarios.</p>';
 $("appointmentSubmit").disabled=true;$("appointmentSubmit").textContent=bookable.length?"Selecciona un servicio":"Servicios sin configurar";
 $("appointmentModal").classList.add("open");$("appointmentModal").setAttribute("aria-hidden","false");
}
function openAppointmentForm(serviceKey,designId=null){
 if(!publicBusinessContext?.capabilities?.includes('appointments')||catalogPresentationMode!=="showcase")return;
 const service=(Array.isArray(catalogSettings.services)?catalogSettings.services:[]).find(item=>item&&item.id===serviceKey&&item.active!==false&&String(item.name||"").trim()&&Number(item.price)>0);
 if(!service)return;
 activeAppointmentProductId=designId;activeAppointmentService=service;activeAppointmentSlot=null;
 $("appointmentForm").reset();
 const design=designId?products.find(item=>item.id===designId):null;
 $("appointmentDesignName").textContent=design?design.name+" · "+service.name:service.name;
 $("appointmentMessage").textContent="";
 renderAppointmentServiceChoices(service.id);
 $("appointmentDate").min=localDateValue();
 $("appointmentSlots").innerHTML='<p class="appointment-slot-hint">Selecciona una fecha para consultar espacios.</p>';
 $("appointmentSubmit").disabled=false;$("appointmentSubmit").textContent="Reservar cita";
 $("appointmentModal").classList.add("open");$("appointmentModal").setAttribute("aria-hidden","false");
}
// @omnira-industry: beauty,salon,barber,wellness,healthcare
// @omnira-flow: appointments
// @omnira-capability: appointment_requests
function closeAppointmentForm(){$("appointmentModal").classList.remove("open");$("appointmentModal").setAttribute("aria-hidden","true");activeAppointmentProductId=null;activeAppointmentSlot=null;activeAppointmentService=null;}
// @omnira-industry: beauty,salon,barber,wellness,healthcare
// @omnira-flow: appointments
// @omnira-capability: appointment_requests,availability_calendar
function formatAppointmentTime(value){
 const match=String(value||"").match(/^(\\d{1,2}):(\\d{2})/);
 if(!match)return String(value||"");
 const hour=Number(match[1]),minute=match[2];
 if(hour<0||hour>23)return String(value);
 return (hour%12||12)+":"+minute+" "+(hour<12?"AM":"PM");
}
let appointmentAvailabilityRequest=0;
async function loadAppointmentSlots(){
 const requestId=++appointmentAvailabilityRequest;
 const date=$("appointmentDate").value,phone=$("appointmentForm").elements.customer_phone.value,host=$("appointmentSlots");activeAppointmentSlot=null;
 if(!date){host.innerHTML="<p class=\"appointment-slot-hint\">Selecciona una fecha.</p>";return;}
 if(phone.replaceAll(" ","").length<8){host.innerHTML="<p class=\"appointment-slot-hint\">Escribe tu teléfono para consultar disponibilidad.</p>";return;}
 host.textContent="Consultando disponibilidad…";
 try{
  const result=await callPublicOrderGateway("get_appointment_slots",phone,{p_store_id:cfg.storeId,p_product_id:null,p_service_key:activeAppointmentService?.id,p_date:date});
  if(requestId!==appointmentAvailabilityRequest||date!==$("appointmentDate").value)return;
  const slots=Array.isArray(result?.slots)?result.slots:[];
  if(!slots.length){host.innerHTML="<p class=\"appointment-slot-hint\">No hay horarios para esta fecha. Prueba otro día.</p>";return;}
  host.innerHTML=slots.map(slot=>"<button type=\"button\" class=\"appointment-slot\" data-start-at=\""+esc(slot.start_at)+"\" data-start=\""+esc(slot.start)+"\" data-end=\""+esc(slot.end)+"\"><strong>"+esc(formatAppointmentTime(slot.start))+"</strong><span>a "+esc(formatAppointmentTime(slot.end))+"</span></button>").join("");
  host.querySelectorAll(".appointment-slot").forEach(button=>button.addEventListener("click",()=>{host.querySelectorAll(".appointment-slot").forEach(item=>item.classList.remove("selected"));button.classList.add("selected");activeAppointmentSlot={start_at:button.dataset.startAt,start:button.dataset.start,end:button.dataset.end};$("appointmentMessage").textContent="Horario seleccionado: "+formatAppointmentTime(activeAppointmentSlot.start)+" a "+formatAppointmentTime(activeAppointmentSlot.end)+".";}));
 }catch(error){
  if(requestId!==appointmentAvailabilityRequest||date!==$("appointmentDate").value)return;
  const status=Number(error.status)||0;
  host.textContent=status===429
   ?"Has consultado muchas veces en poco tiempo. Espera un momento y vuelve a intentarlo."
   :status>=500
    ?"No se pudo consultar el calendario por un problema temporal del servidor. Inténtalo nuevamente."
    :(error.message||"No fue posible consultar la disponibilidad.");
 }
}
// @omnira-industry: beauty,salon,barber,wellness,healthcare
// @omnira-flow: appointments
// @omnira-capability: appointment_requests,customer_contact,availability_calendar
async function submitAppointmentRequest(event){
 if(!publicBusinessContext?.capabilities?.includes('appointments'))return;event.preventDefault();
 const data=new FormData(event.currentTarget),button=$("appointmentSubmit"),message=$("appointmentMessage"),selectedService=activeAppointmentService;
 if(!selectedService||!activeAppointmentSlot){message.textContent="Selecciona un servicio y un horario disponible.";return;}
 const customerName=String(data.get("customer_name")||"").trim(),phone=String(data.get("customer_phone")||"").trim(),serviceKey=selectedService.id;button.disabled=true;button.textContent="Reservando…";message.textContent="";
 try{const result=await callPublicOrderGateway("create_appointment",phone,{p_client_request_id:crypto.randomUUID(),p_store_id:cfg.storeId,p_product_id:activeAppointmentProductId,p_customer_name:customerName,p_customer_phone:phone,p_appointment_start_at:activeAppointmentSlot.start_at,p_service_key:serviceKey});
 if(!result?.success||!result?.id)throw new Error("No recibimos confirmación de la reserva.");
 const date=new Date(result.appointment_start_at).toLocaleString("es-NI",{timeZone:"America/Managua",dateStyle:"full",timeStyle:"short"});message.textContent="Tu cita quedó reservada para "+date+". Servicio: "+String(result.service_name||selectedService.name)+". Precio: "+money(result.service_price??selectedService.price,result.service_currency||catalogSettings.currency_code||"NIO")+". El negocio recibió tu solicitud.";button.textContent="Cita reservada";
 }catch(error){message.textContent=error.message||"No fue posible reservar ese horario.";button.disabled=false;button.textContent="Reintentar reserva";await loadAppointmentSlots();}
}
function closeQuickView(fromPopState=false){const modal=$("quickViewModal");if(!modal.classList.contains("open"))return;modal.classList.remove("open");modal.setAttribute("aria-hidden","true");document.body.classList.remove("modal-open");quickViewProductId=null;if(quickViewHistoryOpen){quickViewHistoryOpen=false;if(!fromPopState)history.back();}}
function renderRestaurantMenu(list){
 const categoryOrder=new Map(categories.map((category,index)=>[category.id,index]));
 const grouped=new Map();
 list.forEach(product=>{
  const key=product.category_id||"uncategorized";
  if(!grouped.has(key))grouped.set(key,{name:product.category?.name||"Nuestra carta",products:[]});
  grouped.get(key).products.push(product);
 });
 const groups=[...grouped.entries()].sort((a,b)=>(categoryOrder.get(a[0])??9999)-(categoryOrder.get(b[0])??9999)||a[1].name.localeCompare(b[1].name,"es"));
 $("productsContainer").classList.add("restaurant-menu-products");
 $("productsContainer").innerHTML=groups.map(([id,group])=>`<section class="restaurant-menu-category" data-category-group="${esc(id)}">
  <header class="restaurant-menu-category-heading"><span>DE NUESTRA COCINA</span><h2>${esc(group.name)}</h2><i aria-hidden="true"></i></header>
  <div class="restaurant-menu-list">${group.products.map(product=>{
   const selectedVariant=variant(product),stock=Number(selectedVariant?.stock||0),made=product.saleMode==="made_to_order",off=!selectedVariant||(!made&&stock<=0),cover=catalogCover(product),coverUrl=cover?url(cover.image_path):"";
   const description=String(product.description||"").trim();
   return `<button type="button" class="restaurant-menu-item ${off?"is-unavailable":""} ${coverUrl?"":"has-no-image"}" data-open="${esc(product.id)}" aria-label="Ver detalles y fotografías de ${esc(product.name)}">
    ${coverUrl?`<span class="restaurant-menu-item-image"><img src="${esc(coverUrl)}" alt="" loading="lazy"></span>`:""}
    <span class="restaurant-menu-item-copy"><span class="restaurant-menu-item-name">${esc(product.name)}</span>${description&&catalogSettings.show_descriptions?`<span class="restaurant-menu-item-description">${esc(description)}</span>`:""}${catalogSettings.show_stock?(made?`<span class="restaurant-menu-item-note">Por encargo · ${product.minimumPreparationDays} día(s) de preparación</span>`:off?'<span class="restaurant-menu-item-note is-sold-out">AGOTADO</span>':""):""}</span>
    ${catalogSettings.show_prices?`<span class="restaurant-menu-item-price">${priceMarkup(product,selectedVariant)}</span>`:""}
   </button>`;
  }).join("")}</div></section>`).join("");
 $("productsContainer").querySelectorAll("[data-open]").forEach(button=>button.onclick=()=>{quickViewImageIndex=0;renderQuickView(button.dataset.open)});
 $("productsContainer").querySelectorAll("[data-appointment]").forEach(button=>button.onclick=()=>openAppointmentForm(button.dataset.appointment));
}
function renderRestaurantMenuHeader(){
 const header=document.querySelector(".site-header");
 if(!header||catalogPageTemplate!=="restaurant")return;
 const brand=cfg.storeName||publicBusinessContext?.businessName||catalogSettings.brand_name||"Restaurante";
 const logo=publicBusinessContext?.logoUrl||"";
 header.classList.add("restaurant-menu-header");
 header.innerHTML=`<div class="restaurant-menu-masthead"><a class="restaurant-menu-brand" href="${esc(publicBusinessUrl("./",{},publicBusinessContext))}">${logo?`<img src="${esc(logo)}" alt="Logo de ${esc(brand)}">`:""}<span>${esc(brand)}</span></a><span class="restaurant-menu-label">CARTA DIGITAL</span></div>`;
 const search=$("productSearch");if(search)search.placeholder="Buscar platillos...";
 const modal=$("quickViewModal");if(modal)modal.setAttribute("aria-label","Detalle del platillo");
 document.title=brand+" | Menú";
}
function renderProducts(){
 const q=norm($("productSearch").value);
 const list=products.filter(p=>(catalogPresentationMode==="showcase"?p.saleMode==="showcase":(p.saleMode==='showcase'||p.saleMode==='made_to_order'||catalogSettings.show_out_of_stock||p.variants.some(v=>Number(v.stock)>0)))&&(activeCategory==="all"||p.category_id===activeCategory)&&norm([p.name,p.description,p.category?.name].join(" ")).includes(q));
 $("productCount").textContent=catalogPresentationMode==="showcase"?`${list.length} ${list.length===1?"diseño":"diseños"}`:catalogPageTemplate==="restaurant"?`${list.length} ${list.length===1?"platillo":"platillos"}`:`${list.length} ${list.length===1?"producto":"productos"}`;
 if(!list.length){
  $("productsContainer").innerHTML=`<div class="empty-state"><h2>${products.length?"No encontramos productos":"Estamos preparando esta colección"}</h2><p>${products.length?"Prueba con otra búsqueda o categoría.":"Pronto encontrarás aquí los productos disponibles."}</p></div>`;
  return;
 }
 if(catalogPageTemplate==="restaurant"){renderRestaurantMenu(list);return;}
 $("productsContainer").classList.remove("restaurant-menu-products");
 const categoryOrder=new Map(categories.map((category,index)=>[category.id,index]));
 const grouped=new Map();
 list.forEach(product=>{
  const key=product.category_id||"uncategorized";
  if(!grouped.has(key))grouped.set(key,{name:product.category?.name||"Productos de la tienda",products:[]});
  grouped.get(key).products.push(product);
 });
 const groups=[...grouped.entries()].sort((a,b)=>(categoryOrder.get(a[0])??9999)-(categoryOrder.get(b[0])??9999)||a[1].name.localeCompare(b[1].name,"es"));
 $("productsContainer").innerHTML=(catalogPresentationMode==="showcase"?'<div class="showcase-section-heading showcase-portfolio-heading"><span>PORTAFOLIO</span><h2>Diseños y trabajos realizados</h2><p>Explora las fotografías y agenda una cita para el diseño que te guste.</p></div>':"")+groups.map(([id,group])=>`<section class="category-group" data-category-group="${esc(id)}"><header class="category-heading"><div class="category-heading-copy"><span class="category-eyebrow">Explora la colección</span><h2>${esc(group.name)}</h2></div><span class="category-heading-count">${group.products.length} ${group.products.length===1?"producto":"productos"}</span></header><div class="category-products">${group.products.map(card).join("")}</div></section>`).join("");
 $("productsContainer").querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>renderQuickView(b.dataset.open));
 // @omnira-industry: beauty,nails,nail_salon,nail_studio,esthetics,salon,barber,wellness,healthcare
 // @omnira-flow: appointments
 // @omnira-capability: appointment_requests,appointment_entrypoint
 $("productsContainer").querySelectorAll("[data-appointment]").forEach(button=>button.onclick=event=>{event.preventDefault();event.stopPropagation();openAppointmentForm(button.dataset.appointment)});
}
const addCooldown=new Map();
function ensureCartFeedback(){
 if(!$("floatingCart")){
  const button=document.createElement("button");button.id="floatingCart";button.className="floating-cart";button.type="button";button.setAttribute("aria-label","Ver carrito");
  button.innerHTML='<span class="floating-cart-icon" aria-hidden="true">🛒</span><span class="floating-cart-label">Carrito</span><span class="floating-cart-count" id="floatingCartCount">0</span>';
  button.addEventListener("click",()=>{if(quickViewProductId)closeQuickView();const goToCart=()=>{$("cartTitle")?.scrollIntoView({behavior:"smooth",block:"center"});$("cart")?.focus?.({preventScroll:true})};requestAnimationFrame(()=>requestAnimationFrame(goToCart))});
  document.body.appendChild(button);
 }
 if(!$("cartToast")){const toast=document.createElement("div");toast.id="cartToast";toast.className="cart-toast";toast.setAttribute("role","status");toast.setAttribute("aria-live","polite");document.body.appendChild(toast)}
}
let cartToastTimer=null;
function showCartToast(message){
 ensureCartFeedback();const toast=$("cartToast");toast.innerHTML='<span class="cart-toast-check">✓</span><span>'+esc(message)+'</span>';toast.classList.add("visible");clearTimeout(cartToastTimer);cartToastTimer=setTimeout(()=>toast.classList.remove("visible"),2100);
}
function showProductCardAdded(productId,variantQuantity){
 const productQuantity=[...cart.values()].filter(item=>item.key.startsWith(productId+":")).reduce((sum,item)=>sum+item.quantity,0);
 const card=[...document.querySelectorAll(".product-card")].find(el=>el.dataset.pid===productId);
 if(card){
  const image=card.querySelector(".product-image-wrap");
  if(image){let badge=image.querySelector(".product-added-badge");if(!badge){badge=document.createElement("span");badge.className="product-added-badge";image.appendChild(badge)}badge.textContent="✓ En tu carrito · "+productQuantity;}
  let note=card.querySelector(".product-added-note");if(!note){note=document.createElement("span");note.className="product-added-note";card.querySelector(".product-content")?.appendChild(note)}
  if(note)note.textContent="En tu carrito · "+productQuantity+" unidad"+(productQuantity===1?"":"es");
 }
 const modalButton=document.querySelector("[data-modal-add='"+CSS.escape(productId)+"']");
 if(modalButton){modalButton.textContent="Agregado ✓ · "+variantQuantity;modalButton.classList.add("is-added");}
 const info=document.querySelector(".quick-view-info");
 if(info){
  let status=info.querySelector(".product-added-confirmation");
  if(!status){status=document.createElement("p");status.className="product-added-confirmation";status.setAttribute("role","status");info.querySelector("[data-modal-add]")?.insertAdjacentElement("afterend",status)}
  if(status)status.textContent="✓ Tienes "+variantQuantity+" unidad"+(variantQuantity===1?"":"es")+" de esta variante en tu carrito.";
 }
}
// @omnira-industry: retail,fashion,hardware,wholesale,general
// @omnira-flow: orders
// @omnira-capability: cart
function add(id,sourceButton){
 if(!publicBusinessContext?.capabilities?.includes('orders'))return false;
 if(cartRestoreFailed){showCartToast("No pudimos recuperar tu carrito global. Recarga el catálogo antes de agregar productos.");return false}
 const p=products.find(x=>x.id===id),v=variant(p),made=p?.saleMode==='made_to_order';if(!p||p.saleMode==='showcase'||!v||(!made&&Number(v.stock)<=0))return false;
 const key=p.id+":"+v.id,now=Date.now(),until=addCooldown.get(key)||0;
 if(now<until){showCartToast("Espera un instante para agregar otra unidad.");return false}
 const item=cart.get(key),qty=(item?.quantity||0)+1;
 if(made&&qty>99){showCartToast("El límite por producto es 99 unidades.");return false}
 if(!made&&qty>Number(v.stock)){showCartToast("No hay más unidades disponibles.");return false}
 addCooldown.set(key,now+750);
 const pricingInfo=pricing(p,v);
 cart.set(key,{key,variant_id:v.id,product_id:p.id,store_id:p.store_id||cfg.storeId,store_name:cfg.storeName||catalogSettings.brand_name||'Tienda',store_slug:cfg.storeSlug||null,name:p.name,price:Number(pricingInfo.final),originalPrice:Number(pricingInfo.original),discounted:pricingInfo.active,currency:currencyOf(p),attributes:attrs(v),quantity:qty,stock:Number(v.stock),sale_mode:p.saleMode,minimum_preparation_days:p.minimumPreparationDays});
 renderCart();showProductCardAdded(p.id,qty);showCartToast("¡"+p.name+" agregado al carrito!");
 if(sourceButton){
  sourceButton.disabled=true;
  sourceButton.textContent="Agregado ✓ · "+qty;
  sourceButton.classList.add("is-added");
  setTimeout(()=>{
   if(!sourceButton.isConnected)return;
   sourceButton.disabled=false;
   sourceButton.classList.remove("is-added");
   sourceButton.textContent="Agregar otra unidad · "+qty;
  },750);
 }
 return true;
}
function cartTotalsByStore(items){
 const groups=new Map();
 for(const item of items){const id=item.store_id||cfg.storeId;const group=groups.get(id)||{name:item.store_name||cfg.storeName||"Tienda",currency:item.currency||"NIO",total:0};group.total+=Number(item.price||0)*Number(item.quantity||0);groups.set(id,group);}
 return [...groups.values()];
}
function formatCartTotals(items){
 const totals=new Map();
 for(const item of items){const currency=item.currency||"NIO";totals.set(currency,(totals.get(currency)||0)+Number(item.price||0)*Number(item.quantity||0));}
 return "Total completo: "+[...totals.entries()].map(([currency,total])=>money(total,currency)).join(" · ");
}
function localDateISO(date=new Date()){
 const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,'0'),d=String(date.getDate()).padStart(2,'0');
 return y+'-'+m+'-'+d;
}
function earliestDeliveryDate(items=[...cart.values()]){
 const maxDays=items.filter(item=>item.sale_mode==='made_to_order').reduce((max,item)=>Math.max(max,Number(item.minimum_preparation_days||0)),0);
 const date=new Date();date.setHours(12,0,0,0);date.setDate(date.getDate()+maxDays);
 return localDateISO(date);
}
function dateForDisplay(value){
 if(!value)return '';
 const parts=value.split('-').map(Number);
 if(parts.length!==3||parts.some(n=>!n))return value;
 return new Date(parts[0],parts[1]-1,parts[2],12).toLocaleDateString('es-NI',{dateStyle:'long'});
}
function renderCart(){
 saveCartDraft();const items=[...cart.values()];ensureCartFeedback();
 const preorderItems=items.filter(item=>item.sale_mode==='made_to_order'),dateWrap=$("requestedDeliveryDateWrap"),dateInput=$("requestedDeliveryDate"),dateHint=$("requestedDeliveryDateHint");
 if(dateWrap&&dateInput){
  dateWrap.hidden=!preorderItems.length;
  if(preorderItems.length){
   const minDate=earliestDeliveryDate(items);
   if(!requestedDeliveryDate||requestedDeliveryDate<minDate)requestedDeliveryDate=minDate;
   dateInput.min=minDate;dateInput.value=requestedDeliveryDate;
   if(dateHint)dateHint.textContent='Fecha más próxima: '+dateForDisplay(minDate)+'. Se aplica a los productos por encargo del carrito.';
  }else{requestedDeliveryDate='';dateInput.value='';dateInput.removeAttribute('min');}
 }
 saveCartDraft();
 const quantity=items.reduce((sum,item)=>sum+item.quantity,0);
 $("floatingCartCount").textContent=quantity;$("floatingCartCount").hidden=quantity===0;$("floatingCart").classList.toggle("has-items",quantity>0);
 if(!$("clearCartBtn")){const clear=document.createElement("button");clear.id="clearCartBtn";clear.type="button";clear.className="clear-cart-button";clear.textContent="Vaciar carrito";clear.onclick=clearSavedCart;$("total").insertAdjacentElement("afterend",clear)}
 $("clearCartBtn").hidden=!items.length;
 if(!items.length){$("cartItems").innerHTML='<p class="empty-cart">Tu carrito global está vacío.</p>';$("total").textContent="Total: "+money(0);return}
 const grouped=new Map();
 items.forEach(item=>{const id=item.store_id||cfg.storeId;const group=grouped.get(id)||{name:item.store_name||cfg.storeName||"Tienda",items:[]};group.items.push(item);grouped.set(id,group)});
 $("cartItems").innerHTML=[...grouped.entries()].map(([storeId,group])=>{
  const subtotal=group.items.reduce((sum,item)=>sum+item.price*item.quantity,0),currency=group.items[0]?.currency||"NIO";
  return '<section class="global-cart-store" data-store-id="'+esc(storeId)+'"><h3>'+esc(group.name)+'</h3>'+group.items.map(i=>{const sub=i.price*i.quantity,a=Object.entries(i.attributes||{}).map(([k,v])=>esc(k)+": "+esc(v)).join(" · "),mode=i.sale_mode==='made_to_order'?'<small class="cart-sale-mode">Por encargo · '+Number(i.minimum_preparation_days||0)+' día(s) de preparación</small>':'';return '<div class="cart-item"><div><strong>'+esc(i.name)+'</strong>'+(a?'<small>'+a+'</small>':'')+mode+'<small>'+i.quantity+' × '+(i.discounted?'<s>'+money(i.originalPrice,i.currency)+'</s> ':'')+money(i.price,i.currency)+' = '+money(sub,i.currency)+'</small></div><button class="remove-button" data-remove="'+esc(i.key)+'" aria-label="Quitar una unidad de '+esc(i.name)+'">−</button></div>'}).join("")+'<p class="global-cart-subtotal">Subtotal: '+money(subtotal,currency)+'</p></section>';
 }).join("");
 $("total").textContent=formatCartTotals(items);
 $("cartItems").querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{const i=cart.get(b.dataset.remove);if(i.quantity>1)i.quantity--;else cart.delete(b.dataset.remove);renderCart();showCartToast("Carrito global actualizado.")});
}
// @omnira-industry: retail,fashion,hardware,wholesale,restaurant,food,general
// @omnira-flow: orders
// @omnira-capability: checkout,order_registration
function invoice(){
 if(!publicBusinessContext?.capabilities?.includes('orders'))return;
 const items=[...cart.values()];if(!items.length){alert("Agrega productos al carrito primero.");return}
 registeredOrder=null;$("shareInvoice").hidden=true;$("shareInvoice").disabled=true;
 const storeCount=new Set(items.map(item=>item.store_id||cfg.storeId)).size;
 $("invoiceArea").innerHTML='<div class="checkout-card"><h2>Carrito global</h2><p>Se registrará un solo pedido global y cada tienda conservará su número interno. Recibirás una sola factura.</p><p class="checkout-delivery-date">Fecha solicitada: <strong>'+esc(requestedDeliveryDate?dateForDisplay(requestedDeliveryDate):"A coordinar")+'</strong></p><form id="checkoutForm" class="checkout-form"><label>Nombre completo<input name="customer_name" required minlength="2" maxlength="120"></label><label>Teléfono<input name="customer_phone" required minlength="8" maxlength="30"></label><label>Modalidad<select name="delivery_method"><option value="to_agree">Por coordinar</option><option value="pickup">Retiro</option><option value="delivery">Envío a domicilio</option></select></label><label>Dirección<textarea name="delivery_address" rows="2" maxlength="500"></textarea></label><label>Notas<textarea name="customer_notes" rows="2" maxlength="500"></textarea></label><label>Método de pago<select name="payment_method" required><option value="transfer">Transferencia</option><option value="cash">Efectivo</option></select></label><div class="checkout-summary"><strong>'+storeCount+' tienda(s) · '+items.length+' línea(s)</strong><span>'+formatCartTotals(items)+'</span></div><button type="submit" class="checkout-submit" id="submitOrder">Registrar pedido</button><p id="checkoutMessage" role="status"></p></form></div>';
 $("invoiceModal").classList.add("open");$("checkoutForm").addEventListener("submit",registerOrder);
}
let activeOrderRequestIds=new Map(),activeGlobalRequestId=null,registeredOrder=null;
async function registerOrder(e){
 e.preventDefault();const form=e.currentTarget,button=$("submitOrder"),message=$("checkoutMessage"),data=new FormData(form);button.disabled=true;button.textContent="Registrando…";message.textContent="";
 const items=[...cart.values()],customer={name:String(data.get("customer_name")).trim(),phone:String(data.get("customer_phone")).trim(),method:String(data.get("delivery_method")),payment:String(data.get("payment_method")||"cash"),address:String(data.get("delivery_address")||"").trim(),notes:String(data.get("customer_notes")||"").trim()};
 const chosenDate=requestedDeliveryDate||localDateISO();
 const orderItems=items.map(item=>({store_id:item.store_id||cfg.storeId,variant_id:item.variant_id,quantity:item.quantity,requested_delivery_date:chosenDate}));
 if(orderItems.some(item=>!item.store_id||!item.variant_id)){message.textContent="Hay un producto sin tienda o variante de origen. Actualiza el catálogo y vuelve a intentarlo.";button.disabled=false;button.textContent="Reintentar";return;}
 try{
  activeGlobalRequestId=activeGlobalRequestId||crypto.randomUUID();saveCartDraft();
  const result=await callPublicOrderGateway("create_order",customer.phone,{
   p_client_request_id:activeGlobalRequestId,p_customer_name:customer.name,p_customer_phone:customer.phone,
   p_delivery_method:customer.method,p_delivery_address:customer.address||null,p_customer_notes:customer.notes||null,
   p_payment_method:customer.payment,p_items:orderItems,p_store_request_ids:Object.fromEntries(activeOrderRequestIds)
  });
  const orders=Array.isArray(result?.orders)?result.orders:[];
  if(!result?.global_order_id||!orders.length)throw new Error("El servidor no devolvió el pedido global completo.");
  registeredOrder={id:result.global_order_id,number:result.global_order_number};
  const currencyTotals=Object.entries(result.totals_by_currency||{}).map(([currency,total])=>money(total,currency)).join(" · ");
  $("invoiceArea").innerHTML='<div class="invoice invoice-saved"><p class="invoice-kicker">COMPRA REGISTRADA</p><h2>'+esc(publicBusinessContext?.businessName||"Tienda")+'</h2><div class="invoice-order-number">Pedido global #'+esc(result.global_order_number)+'</div><p class="checkout-delivery-date">Fecha solicitada: '+esc(dateForDisplay(result.requested_delivery_date||requestedDeliveryDate))+'</p><p>Tu compra se registró en un solo pedido. Cada tienda conserva su número interno.</p>'+orders.map(order=>'<section class="global-order-receipt"><h3>'+esc(order.store_name||"Tienda")+'</h3><div class="invoice-order-number">Pedido de tienda #'+esc(order.order_number)+'</div>'+order.items.map(item=>'<div class="invoice-line"><strong>'+esc(item.product_name||"Producto")+'</strong><small>Cantidad: '+Number(item.quantity)+' unidad'+(Number(item.quantity)===1?"":"es")+'</small><span>'+money(Number(item.unit_price)*Number(item.quantity),item.currency||order.currency)+'</span></div>').join("")+'<p class="store-subtotal">Subtotal de '+esc(order.store_name||"tienda")+': '+money(Number(order.total||0),order.currency||"NIO")+'</p></section>').join("")+'<hr><h2 class="invoice-total">Total completo: '+currencyTotals+'</h2></div>';
  $("shareInvoice").hidden=false;$("shareInvoice").disabled=false;cart.clear();activeOrderRequestIds.clear();activeGlobalRequestId=null;renderCart();
 }catch(err){console.error(err);message.textContent=err.message||"No fue posible registrar la compra.";button.disabled=false;button.textContent="Reintentar registro";}
}
function normalizeTrackingPhone(value){
 let digits=String(value||"").replace(/\D/g,"");
 if(digits.startsWith("00"))digits=digits.slice(2);
 if(digits.length===8)digits="505"+digits;
 return digits.length>=10&&digits.length<=15?"+"+digits:"";
}
let currentTrackedOrders=[];
let currentTrackedPhone="";
function formatOrderDate(value){const date=new Date(value);return Number.isNaN(date.getTime())?"":date.toLocaleString("es-NI");}
function trackingMode(){
 return document.querySelector('[data-track-mode].active')?.dataset.trackMode||"phone";
}
function setTrackingMode(mode){
 document.querySelectorAll("[data-track-mode]").forEach(button=>button.classList.toggle("active",button.dataset.trackMode===mode));
 const phoneField=$("trackOrderPhoneField"),numberField=$("trackOrderNumberField");
 if(phoneField)phoneField.hidden=mode!=="phone";
 if(numberField)numberField.hidden=mode!=="number";
 $("trackOrderPhone").required=mode==="phone";
 $("trackOrderNumber").required=mode==="number";
 $("trackOrderResult").textContent="";
}
function renderCustomerOrders(rows){
 currentTrackedOrders=rows||[];
 const box=$("trackOrderResult");
 if(!currentTrackedOrders.length){box.textContent="No encontramos pedidos asociados a este número telefónico.";return}
 box.innerHTML='<div class="customer-orders-list">'+currentTrackedOrders.map(order=>{
  const status=orderStatusLabels[order.status]||order.status;
  const heading=order.global_order_id?"Pedido global #":"Pedido #";
  return '<article class="customer-order-status"><div class="customer-order-status-head"><strong>'+heading+esc(order.order_number)+'</strong><span class="order-status '+esc(order.status)+'">'+esc(status)+'</span></div><p>'+esc(order.store_name||"Tienda")+'</p><time>'+esc(formatOrderDate(order.created_at))+'</time><button type="button" class="customer-order-details" data-order-number="'+esc(order.order_number)+'" data-global-order="'+(order.global_order_id?"true":"false")+'">Ver detalle del pedido</button></article>';
 }).join("")+'</div><button type="button" class="customer-order-whatsapp" id="trackAnotherPhone">Consultar otro número</button>';
 box.querySelectorAll("[data-order-number]").forEach(button=>button.addEventListener("click",()=>showOrderDetails(button.dataset.orderNumber,true,button.dataset.globalOrder==="true")));
 $("trackAnotherPhone")?.addEventListener("click",()=>{
  $("trackOrderPhone").value="";$("trackOrderResult").textContent="";$("trackOrderPhone").focus();
 });
}
function renderOrderDetails(order){
 const box=$("trackOrderResult"),status=orderStatusLabels[order.status]||order.status;
 const paymentLabels={pending:"Pendiente",pending_payment:"Pendiente",paid:"Pagado",partially_paid:"Pago parcial",refunded:"Reembolsado",failed:"No procesado",cancelled:"Cancelado"};
 const deliveryLabels={pickup:"Retiro en tienda",delivery:"Envío a domicilio",to_agree:"Entrega por coordinar"};
 const items=Array.isArray(order.items)?order.items:[];
 const history=Array.isArray(order.status_history)?order.status_history:[];
 const storeOrders=Array.isArray(order.store_orders)?order.store_orders:[];
 const storeStatusMarkup=storeOrders.length?'<section class="customer-order-store-statuses"><h3>Estado por tienda</h3>'+storeOrders.map(store=>'<div><span>'+esc(store.store_name)+' · Pedido #'+esc(store.order_number)+'</span><strong class="order-status '+esc(store.status)+'">'+esc(orderStatusLabels[store.status]||store.status)+'</strong></div>').join('')+'</section>':'';
 const itemMarkup=items.map(item=>{
  const attributes=item.attributes&&typeof item.attributes==="object"?Object.entries(item.attributes).filter(([key])=>!String(key).startsWith("_")).map(([key,value])=>esc(key)+": "+esc(value)).join(" · "):"";
  return '<article class="customer-order-item"><div><strong>'+(item.store_name?"["+esc(item.store_name)+" · Pedido #"+esc(item.store_order_number||"")+"] ":"")+esc(item.product_name||"Producto")+'</strong>'+(attributes?'<small>'+attributes+'</small>':'')+'<small>'+Number(item.quantity||0)+' × '+money(item.unit_price,item.currency||order.currency)+'</small></div><strong>'+money(item.line_total,item.currency||order.currency)+'</strong></article>';
 }).join("");
 const timeline=history.map(entry=>'<li><div><span>'+esc(orderStatusLabels[entry.status]||entry.status||"Actualización")+'</span></div><time>'+esc(formatOrderDate(entry.created_at))+'</time></li>').join("");
 box.innerHTML='<button type="button" class="customer-order-whatsapp" id="backToCustomerOrders">← Volver a pedidos</button><article class="customer-order-status customer-order-detail"><div class="customer-order-status-head"><strong>'+(order.global_order_id?"Pedido global #":"Pedido #")+esc(order.order_number)+'</strong><span class="order-status '+esc(order.status)+'">'+esc(status)+'</span></div><p>'+esc(order.store_name||"Tienda")+'</p><time>'+esc(formatOrderDate(order.created_at))+'</time>'+storeStatusMarkup+'<div class="customer-order-meta"><p><span>Entrega</span><strong>'+esc(deliveryLabels[order.delivery_method]||"Por coordinar")+'</strong></p><p><span>Pago</span><strong>'+esc(paymentLabels[order.payment_status]||"Estado pendiente de actualización")+'</strong></p></div><h3>Resumen de tu compra</h3><div class="customer-order-items">'+(itemMarkup||"<p>No hay artículos disponibles para mostrar.</p>")+'</div><div class="customer-order-totals"><p><span>Subtotal</span><strong>'+money(order.subtotal,order.currency)+'</strong></p>'+(Number(order.discount_total)>0?'<p><span>Descuento</span><strong>−'+money(order.discount_total,order.currency)+'</strong></p>':'')+'<p class="customer-order-grand-total"><span>Total completo</span><strong>'+money(order.total,order.currency)+'</strong></p></div></article>'+(timeline?'<section class="customer-order-history"><h3>Seguimiento</h3><ol class="customer-order-timeline">'+timeline+'</ol></section>':'');
 $("backToCustomerOrders")?.addEventListener("click",()=>renderCustomerOrders(currentTrackedOrders));
}
async function showOrderDetails(orderNumber,fromPhone=false,isGlobal=false){
 const box=$("trackOrderResult");
 const number=String(orderNumber||"").replace(/\D/g,"");
 if(!number||number.length>18){box.textContent="Ingresa un número de pedido válido.";return}
 if(!currentTrackedPhone){box.textContent="Verifica el teléfono registrado para consultar los detalles del pedido.";return}
 box.textContent="Cargando detalle del pedido…";
 try{
  const args={p_phone:currentTrackedPhone,p_business_id:publicBusinessContext.businessId};
  const data=await callPublicOrderGateway("track_details",currentTrackedPhone,{order_number:number,is_global:isGlobal});
  const order=Array.isArray(data)?data[0]:data;
  if(!order){box.textContent="No encontramos un pedido con ese número y teléfono.";return}
  renderOrderDetails(order);
 }catch(err){
  console.error("No se pudo consultar el detalle del pedido:",err);
  box.textContent=err?.message||"No fue posible consultar el pedido. Inténtalo nuevamente.";
 }
}
// @omnira-industry: retail,fashion,hardware,wholesale,restaurant,food,general
// @omnira-flow: orders
// @omnira-capability: order_tracking
async function trackOrder(){
 if(!publicBusinessContext?.capabilities?.includes('order_tracking'))return;
 const box=$("trackOrderResult"),button=$("trackOrderSubmit"),mode=trackingMode();
 button.disabled=true;button.textContent="Consultando…";
 try{
  if(mode==="number"){
   const number=String($("trackOrderNumber").value||"").replace(/\D/g,"");
   const phone=normalizeTrackingPhone($("trackOrderPhone").value);
   if(!number||number.length>18){box.textContent="Ingresa un número de pedido válido.";return}
   if(!phone){box.textContent="Ingresa el teléfono registrado en el pedido. Para Nicaragua, puedes escribir los 8 dígitos locales.";return}
   currentTrackedPhone=phone;
   await showOrderDetails(number,false);
   return;
  }
  const phone=normalizeTrackingPhone($("trackOrderPhone").value);
  if(!phone){box.textContent="Ingresa un número válido. Para Nicaragua, puedes escribir los 8 dígitos locales.";return}
  currentTrackedPhone=phone;
  box.textContent="Buscando pedidos asociados al teléfono…";
  const data=await callPublicOrderGateway("track_phone",phone);
  renderCustomerOrders(data||[]);
 }catch(err){
  console.error("No se pudieron consultar los pedidos:",err);
  box.textContent=err?.message||"No fue posible consultar los pedidos. Inténtalo nuevamente.";
 }finally{
  button.disabled=false;button.textContent="Consultar";
 }
}
let html2canvasLoadPromise;
function loadHtml2Canvas(){
 if(window.html2canvas)return Promise.resolve(window.html2canvas);
 if(!html2canvasLoadPromise)html2canvasLoadPromise=new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src="https://html2canvas.hertzen.com/dist/html2canvas.min.js";
  script.async=true;
  script.onload=()=>window.html2canvas?resolve(window.html2canvas):reject(new Error("No se cargó html2canvas"));
  script.onerror=()=>{html2canvasLoadPromise=null;reject(new Error("No se pudo cargar html2canvas"))};
  document.head.appendChild(script);
 });
 return html2canvasLoadPromise;
}
const orderStatusLabels={pending_confirmation:"Pendiente de confirmación",confirmed:"Confirmado",preparing:"En preparación",ready_for_delivery:"Listo para entregar",in_transit:"En camino",delivered:"Entregado",cancelled_by_customer:"Cancelado por ti",cancelled_by_store:"Cancelado por la tienda",rejected:"Rechazado"};
async function share(){try{if(!registeredOrder?.id||!$("invoiceArea").querySelector(".invoice-saved"))throw new Error("Primero registra el pedido para poder compartir su comprobante.");const renderInvoice=await loadHtml2Canvas();const canvas=await renderInvoice($("invoiceArea"),{backgroundColor:"#fff",scale:2}),blob=await new Promise(r=>canvas.toBlob(r,"image/png"));if(!blob)throw Error("No se generó la imagen");const safeBusinessName=String(publicBusinessContext?.businessName||"Tienda").replace(/[^a-z0-9_-]+/gi,"-");const file=new File([blob],"Pedido-"+safeBusinessName+".png",{type:"image/png"});if(navigator.share&&navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:"Pedido "+(publicBusinessContext?.businessName||"Tienda"),text:"Hola, me gustaría realizar este pedido."});else{const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=file.name;a.click();URL.revokeObjectURL(u);alert("La proforma se descargó. Puedes adjuntarla en WhatsApp.")}}catch(e){if(!String(e.message).toLowerCase().includes("cancel")){console.error(e);alert("No fue posible compartir la proforma.")}}}
async function resolveCatalogStore(){
 publicBusinessContext=await resolvePublicBusiness(supabase);
 const {data:homepageRow,error:homepageError}=await supabase.from("homepage_settings").select("settings").eq("business_id",publicBusinessContext.businessId).maybeSingle();
 const approvedHomepageTemplates=new Set(["original","restaurant","hardware","fashion","home","nails"]);
 const configuredTemplate=String(homepageRow?.settings?.page_template||"").trim().toLowerCase();
 if(homepageError||!homepageRow||!approvedHomepageTemplates.has(configuredTemplate)){
  document.body.classList.add("homepage-setup-required");
  document.querySelectorAll(".catalog-header,.store-switcher,.catalog-layout,.catalog-footer,.back-home").forEach(node=>{node.hidden=true;node.setAttribute("aria-hidden","true");});
  const target=document.querySelector("main")||document.body;
  target.innerHTML='<section class="empty-state"><h1>Esta tienda todavía no está publicada.</h1><p>El propietario debe seleccionar y guardar una plantilla aprobada antes de habilitar el acceso público.</p></section>';
  return false;
 }
 catalogPageTemplate=configuredTemplate;
 document.documentElement.dataset.catalogTemplate="original";
 document.body.dataset.catalogTemplate="original";
 applyPublicBusinessIdentity(publicBusinessContext);
 void syncPublicActivitiesLink(supabase,publicBusinessContext,$("publicActivitiesLink"));
 catalogSettings.brand_name=publicBusinessContext.businessName;
 const backHome=document.querySelector(".back-home");
 if(backHome){backHome.href=publicBusinessUrl("./",{},publicBusinessContext);backHome.textContent="← Volver al inicio";}
 await renderBusinessStoreSwitcher();
 if(cfg.storeId){
  const {data:configuredStore,error:storeError}=await supabase.from("stores").select("id,name,slug,is_active,catalog_enabled").eq("id",cfg.storeId).eq("business_id",publicBusinessContext.businessId).maybeSingle();
  if(storeError)throw storeError;
  if(!configuredStore||!configuredStore.is_active||configuredStore.catalog_enabled===false){
   $("catalogMessage").textContent="Este catálogo no está disponible o fue desactivado.";
   $("productsContainer").innerHTML='<div class="empty-state"><h2>Catálogo no disponible</h2><p>Esta tienda no pertenece al negocio de este enlace, está inactiva o su catálogo fue deshabilitado.</p></div>';
   return false;
  }
  cfg.storeSlug=configuredStore.slug;cfg.storeName=configuredStore.name;
  return true;
 }
 const slug=new URLSearchParams(window.location.search).get("tienda");
 let query=supabase.from("stores").select("id,name,slug,description,is_active,catalog_enabled").eq("business_id",publicBusinessContext.businessId).eq("is_active",true).eq("catalog_enabled",true).order("name");
 if(slug)query=query.eq("slug",slug);
 const {data,error}=slug?await query.maybeSingle():await query;
 if(error)throw error;
 if(slug){
  if(!data){$("catalogMessage").textContent="Este catálogo no está disponible o fue desactivado.";$("productsContainer").innerHTML='<div class="empty-state"><h2>Catálogo no disponible</h2><p>Esta tienda no pertenece al negocio de este enlace o está desactivada.</p></div>';return false;}
  cfg.storeId=data.id;cfg.storeSlug=data.slug;cfg.storeName=data.name;
  document.title=data.name+" | "+publicBusinessContext.businessName;
  const back=document.querySelector(".back-home");if(back){back.href=publicBusinessUrl("./",{},publicBusinessContext);back.textContent="← Volver al inicio";}
  return true;
 }
 const stores=data||[];
 if(!stores.length){$("catalogMessage").textContent="Todavía no hay catálogos activos.";$("productsContainer").innerHTML='<div class="empty-state"><h2>No hay catálogos disponibles</h2><p>Vuelve más tarde para explorar las tiendas.</p></div>';return false;}
 if(stores.length===1){cfg.storeId=stores[0].id;cfg.storeSlug=stores[0].slug;cfg.storeName=stores[0].name;return true;}
 const container=$("productsContainer");
 $("catalogMessage").textContent="";
 $("categoryNav").hidden=true;$("productSearch").closest(".search-wrap").hidden=true;$("productCount").hidden=true;
 document.querySelector(".cart")?.setAttribute("hidden","");
 container.innerHTML='<section class="store-selector"><p class="eyebrow">'+esc(publicBusinessContext.businessName)+'</p><h1>Elige una tienda</h1><p>Selecciona la colección que deseas explorar.</p><div class="store-selector-grid">'+stores.map(store=>'<a class="store-selector-card" href="'+esc(publicBusinessUrl("catalogo/index.html",{tienda:store.slug},publicBusinessContext))+'"><strong>'+esc(store.name)+'</strong><span>'+esc(store.description||"Explorar catálogo")+'</span><b>Ver catálogo ↗</b></a>').join("")+'</div></section>';
 return false;
}
async function renderBusinessStoreSwitcher(){
 const links=document.querySelector(".store-switcher-links");
 if(!links||!publicBusinessContext)return;
 const {data,error}=await supabase.from("stores").select("name,slug").eq("business_id",publicBusinessContext.businessId).eq("is_active",true).eq("catalog_enabled",true).order("homepage_order").order("name");
 if(error){console.warn("No se pudieron cargar los enlaces de tiendas:",error.message);const nav=links.closest(".store-switcher");if(nav)nav.hidden=true;return;}
 const current=new URLSearchParams(window.location.search).get("tienda");
 const items=[];
 for(const store of data||[]){
  const url=publicBusinessUrl("catalogo/index.html",{tienda:store.slug},publicBusinessContext);
  items.push('<a class="store-switcher-link" href="'+esc(url)+'"'+(current===store.slug?' aria-current="page"':'')+'>'+esc(store.name)+'</a>');
 }
 links.innerHTML=items.join("");
 links.querySelectorAll("a,button").forEach(element=>{if(/^todas las tiendas$/i.test(element.textContent.trim()))element.remove();});
 const nav=links.closest(".store-switcher");
 if(nav) {
  nav.hidden=!items.length;
  nav.setAttribute("aria-label","Tiendas de "+(publicBusinessContext.businessName||"este negocio"));
 }
}
function orderCatalogCategories(list, products, settings) {
 const mode = settings?.category_order_mode || "alphabetical_asc";
 const ordered = [...(list || [])];
 const nameCompare = (a,b) => String(a.name || "").localeCompare(String(b.name || ""), "es", {sensitivity:"base"});
 const counts = new Map(ordered.map(category => [category.id, 0]));
 (products || []).forEach(product => {
  if (product.category_id && counts.has(product.category_id)) counts.set(product.category_id, counts.get(product.category_id) + 1);
 });
 if (mode === "custom") {
  const saved = Array.isArray(settings?.category_order) ? settings.category_order : [];
  const position = new Map(saved.map((id,index) => [id,index]));
  ordered.sort((a,b) => (position.has(a.id) ? position.get(a.id) : Number.MAX_SAFE_INTEGER) - (position.has(b.id) ? position.get(b.id) : Number.MAX_SAFE_INTEGER) || nameCompare(a,b));
 } else if (mode === "alphabetical_desc") {
  ordered.sort((a,b) => nameCompare(b,a));
 } else if (mode === "product_count_desc") {
  ordered.sort((a,b) => (counts.get(b.id)||0) - (counts.get(a.id)||0) || nameCompare(a,b));
 } else if (mode === "product_count_asc") {
  ordered.sort((a,b) => (counts.get(a.id)||0) - (counts.get(b.id)||0) || nameCompare(a,b));
 } else {
  ordered.sort(nameCompare);
 }
 return ordered;
}
// @omnira-industry: dynamic-business-industry
// @omnira-flow: catalog,showcase,menu,appointments,orders
// @omnira-capability: catalog_routing,experience_selection
async function load(){
 $("catalogMessage").textContent="Cargando catálogo…";
 try{
  if(!await resolveCatalogStore()){document.documentElement.classList.remove("catalog-theme-pending");if(orderTrackingOnly)document.documentElement.classList.remove("order-tracking-pending");return;}
  // Recuperar y aplicar el tema antes de revelar cualquier parte del catálogo.
  // La vista de consulta de pedidos también respeta la identidad visual de la tienda.
  const settingsResult=await supabase.from("store_settings").select("settings").eq("store_id",cfg.storeId).maybeSingle();
  if(settingsResult.error)throw new Error("No se pudo verificar la configuración propia de esta tienda: "+settingsResult.error.message);
  const savedSettings=settingsResult.data?.settings||{};
  if(savedSettings.presentation_mode==="menu"&&publicBusinessContext?.capabilities?.includes("menu")){
   const menuUrl=publicBusinessUrl("menu/index.html",{tienda:cfg.storeSlug},publicBusinessContext);
   window.location.replace(menuUrl);
   return;
  }
  const isShowcaseRoute=/\/showcase(?:\/index\.html)?\/?$/i.test(location.pathname);
  // @omnira-industry: beauty,salon,barber,wellness,healthcare
  // @omnira-flow: appointments
  // @omnira-capability: appointments,showcase
  const appointmentOnly=publicBusinessContext?.isAppointmentOnly===true;
  if(appointmentOnly&&!isShowcaseRoute){
   window.location.replace(publicBusinessUrl("showcase/index.html",{tienda:cfg.storeSlug},publicBusinessContext));
   return;
  }
  if(savedSettings.presentation_mode==="showcase"&&!isShowcaseRoute){
   window.location.replace(publicBusinessUrl("showcase/index.html",{tienda:cfg.storeSlug},publicBusinessContext));
   return;
  }
  if(savedSettings.presentation_mode!=="showcase"&&isShowcaseRoute&&!appointmentOnly){
   window.location.replace(publicBusinessUrl("catalogo/index.html",{tienda:cfg.storeSlug},publicBusinessContext));
   return;
  }
  catalogPresentationMode=(appointmentOnly||savedSettings.presentation_mode==="showcase")?"showcase":"catalog";
  const activeExperienceSettings=catalogPresentationMode==="showcase"
   ? {...savedSettings,...(savedSettings.showcase||{})}
   : savedSettings;
  if(settingsResult.data?.settings)catalogSettings={...catalogSettings,...activeExperienceSettings,services:Array.isArray(activeExperienceSettings.services)?activeExperienceSettings.services:[]};
  else catalogSettings={...catalogSettings,brand_name:cfg.storeName||publicBusinessContext.businessName,whatsapp_number:"",instagram_url:"",facebook_url:"",show_footer:false,show_whatsapp_contact:false};
  applyCatalogSettings();
  if(catalogPresentationMode==="showcase"){
   document.body.classList.add("showcase-catalog","showcase-services-mode");
   document.title=(catalogSettings.brand_name||cfg.storeName||"Tienda")+" | Showcase";
   const legacyCommerceSections=[
    document.querySelector("main > .catalog-tools"),
    document.querySelector("main > .cart, .cart"),
    document.querySelector("#orderTracking"),
    document.querySelector(".store-switcher")
   ];
   legacyCommerceSections.forEach(element=>{
    if(!element)return;
    element.hidden=true;
    element.setAttribute("aria-hidden","true");
    element.style.setProperty("display","none","important");
   });
   const search=document.querySelector("#productSearch");
   if(search)search.value="";
   activeCategory="all";
  }
  enforceFixedBackHome();
  document.documentElement.classList.remove("catalog-theme-pending");
  // La consulta no necesita cargar productos, variantes ni carrito.
  if(orderTrackingOnly){document.documentElement.classList.remove("order-tracking-pending");return;}
  const [pr,cr]=await Promise.all([
   supabase.from("products").select("id,store_id,category_id,name,description,details,price,currency,is_active,is_archived,sale_mode,minimum_preparation_days,discount_type,discount_value,discount_starts_at,discount_ends_at").eq("store_id",cfg.storeId).eq("is_active",true).eq("is_archived",false).order("name"),
   supabase.from("categories").select("id,name,slug,sale_mode,minimum_preparation_days").eq("store_id",cfg.storeId).eq("is_active",true).order("name")
  ]);
  for(const r of [pr,cr])if(r.error)throw r.error;
  categories=orderCatalogCategories(cr.data||[],pr.data||[],catalogSettings);
  if(requestedCategorySlug){
   const requestedCategory=categories.find(category=>String(category.slug||"").toLowerCase()===requestedCategorySlug);
   if(requestedCategory)activeCategory=requestedCategory.id;
  }
  const ids=pr.data.map(p=>p.id);
  let vr={data:[]},cor={data:[]},ir={data:[]},visual={data:[]},imageRules={data:[]};
  if(ids.length){
   [vr,cor,ir,visual]=await Promise.all([
    supabase.from("product_variants").select("id,product_id,sku,attributes,stock,price_override,discount_mode,discount_type,discount_value,discount_starts_at,discount_ends_at,is_active").in("product_id",ids).eq("is_active",true),
    supabase.from("product_colors").select("id,product_id,name,hex_code,sort_order,is_active").in("product_id",ids).eq("is_active",true).order("sort_order"),
    supabase.from("product_images").select("id,product_id,variant_id,color_id,image_path,sort_order,is_primary,is_catalog_cover,is_active").in("product_id",ids).eq("is_active",true).order("sort_order"),
    supabase.from("product_visual_attributes").select("product_id,attribute_name,is_visual").in("product_id",ids).eq("is_visual",true)
   ]);
   for(const r of [vr,cor,ir,visual])if(r.error)throw r.error;
   const imageIds=ir.data.map(i=>i.id);
   if(imageIds.length){
    imageRules=await supabase.from("product_image_attribute_values")
      .select("image_id,attribute_name,attribute_value").in("image_id",imageIds);
    if(imageRules.error)throw imageRules.error;
   }
  }
  const cm=new Map(categories.map(c=>[c.id,c]));
  const visualByProduct=new Map();
  (visual.data||[]).forEach(row=>{
   if(!visualByProduct.has(row.product_id))visualByProduct.set(row.product_id,new Set());
   visualByProduct.get(row.product_id).add(row.attribute_name);
  });
  const rulesByImage=new Map();
  (imageRules.data||[]).forEach(row=>{
   if(!rulesByImage.has(row.image_id))rulesByImage.set(row.image_id,{});
   rulesByImage.get(row.image_id)[row.attribute_name]=row.attribute_value;
  });
  products=pr.data.map(p=>({
   ...p,category:cm.get(p.category_id),
   saleMode:p.sale_mode||cm.get(p.category_id)?.sale_mode||catalogSettings.sale_mode||'stock',
   minimumPreparationDays:Number(p.minimum_preparation_days??cm.get(p.category_id)?.minimum_preparation_days??catalogSettings.minimum_preparation_days??0),
   variants:vr.data.filter(v=>v.product_id===p.id),
   colors:cor.data.filter(c=>c.product_id===p.id),
   visualAttributes:[...(visualByProduct.get(p.id)||[])],
   images:ir.data.filter(i=>i.product_id===p.id).map(i=>({...i,attributeValues:rulesByImage.get(i.id)||{}}))
  }));
  // Mantener productos sin variantes para permitir abrir fichas desde enlaces directos.
  // Se muestran como no disponibles; esto no habilita compras sin stock.
  // La colección se pinta antes de restaurar el carrito: un fallo del carrito
  // nunca debe borrar productos que ya se consultaron correctamente.
  renderCategories();
  if(catalogPresentationMode==="showcase")renderShowcaseServices();
  renderProducts();
  $("catalogMessage").textContent="";
  try{
   if(catalogPresentationMode!=="showcase"){
    await restoreCartDraft();
    renderCart();
   }
  }catch(cartError){
   console.error("Los productos cargaron, pero falló la restauración o el renderizado del carrito:",cartError);
   const cartItems=$("cartItems");
   if(cartItems)cartItems.innerHTML='<p class="empty-cart">No fue posible recuperar el carrito. Tus productos siguen disponibles.</p>';
  }
  if(requestedProductId&&products.some(product=>product.id===requestedProductId))renderQuickView(requestedProductId);
 }catch(e){
  console.error("Catalog load error",e);
  if(products.length){
   $("catalogMessage").textContent="Los productos se recuperaron, pero hubo un problema al completar la vista. Actualiza la página si falta algún dato.";
   try{renderCategories();renderProducts();}catch(renderError){console.error("Catalog render error",renderError);}
  }else{
   $("catalogMessage").textContent="No fue posible cargar el catálogo. Revisa la conexión y los permisos de lectura de Supabase.";
   $("productsContainer").innerHTML='<div class="empty-state"><h2>No se pudo cargar la colección</h2><p>Verifica la conexión y la configuración de Supabase.</p></div>';
  }
 }
 document.documentElement.classList.remove("catalog-theme-pending");
 if(orderTrackingOnly)document.documentElement.classList.remove("order-tracking-pending");
}
$("quickViewClose").onclick=closeQuickView;$("quickViewModal").addEventListener("click",e=>{if(e.target.id==="quickViewModal")closeQuickView()});document.addEventListener("keydown",e=>{if(e.key==="Escape"){const lightbox=document.getElementById("catalogImageLightbox");if(lightbox){lightbox.remove();document.body.classList.remove("catalog-image-lightbox-open");e.stopPropagation();}else closeQuickView();}});window.addEventListener("popstate",()=>{if(quickViewHistoryOpen)closeQuickView(true)});
// Sparkle Trail: mouse en escritorio y eventos táctiles nativos en móviles.
const sparkleLastPoint=new WeakMap();
const activeSparkleTouches=new Map();
function spawnSparkle(host,x,y,count=1){
 if(!host||!host.querySelector("img"))return;
 host.classList.add("sparkle-host");
 const existing=host.querySelectorAll(".sparkle-particle");
 const available=Math.max(0,22-existing.length);
 for(let i=0;i<Math.min(count,available);i++){
  const angle=count>1?(Math.PI*2*i/count)+(Math.random()*.35):Math.random()*Math.PI*2;
  const radius=count>1?(5+Math.random()*17):0;
  const p=document.createElement("span");
  p.className="sparkle-particle";
  p.textContent=Math.random()>.38?"✦":"✧";
  p.style.left=(x+Math.cos(angle)*radius)+"px";
  p.style.top=(y+Math.sin(angle)*radius)+"px";
  p.style.setProperty("--sparkle-size",(count>1?8+Math.random()*13:7+Math.random()*12)+"px");
  p.style.setProperty("--sparkle-drift",(Math.random()*30-15)+"px");
  p.style.setProperty("--sparkle-rise",(18+Math.random()*22)+"px");
  p.style.setProperty("--sparkle-rotation",(Math.random()*100-50)+"deg");
  host.appendChild(p);
  p.addEventListener("animationend",()=>p.remove(),{once:true});
 }
}
function sparkleHostFrom(target){
 return target instanceof Element?target.closest(".product-image-wrap,.quick-view-media"):null;
}
function sparklePoint(host,clientX,clientY){
 const rect=host.getBoundingClientRect();
 return {host,x:clientX-rect.left,y:clientY-rect.top,clientX,clientY};
}
// Escritorio: el rastro sigue el cursor.
document.addEventListener("pointermove",e=>{
 if(e.pointerType!=="mouse")return;
 const host=sparkleHostFrom(e.target);if(!host)return;
 const point=sparklePoint(host,e.clientX,e.clientY),prev=sparkleLastPoint.get(host);
 if(prev&&Math.hypot(point.x-prev.x,point.y-prev.y)<8)return;
 sparkleLastPoint.set(host,point);
 spawnSparkle(host,point.x,point.y);
},{passive:true});
// Móvil: touch events permiten continuar leyendo el dedo aunque el navegador
// también esté desplazando la página (pointercancel suele cortar ese gesto).
document.addEventListener("touchstart",e=>{
 for(const touch of e.changedTouches){
  const host=sparkleHostFrom(e.target);if(!host)continue;
  const point=sparklePoint(host,touch.clientX,touch.clientY);
  activeSparkleTouches.set(touch.identifier,point);
  spawnSparkle(host,point.x,point.y,7);
 }
},{passive:true});
document.addEventListener("touchmove",e=>{
 for(const touch of e.changedTouches){
  const prev=activeSparkleTouches.get(touch.identifier);if(!prev)continue;
  const rect=prev.host.getBoundingClientRect();
  const x=touch.clientX-rect.left,y=touch.clientY-rect.top;
  // Mantener la estela dentro de la imagen y evitar partículas demasiado juntas.
  if(touch.clientX<rect.left||touch.clientX>rect.right||touch.clientY<rect.top||touch.clientY>rect.bottom)continue;
  if(Math.hypot(x-prev.x,y-prev.y)<7)continue;
  spawnSparkle(prev.host,x,y,Math.random()>.55?2:1);
  activeSparkleTouches.set(touch.identifier,{host:prev.host,x,y,clientX:touch.clientX,clientY:touch.clientY});
 }
},{passive:true});
const stopSparkleTouch=e=>{for(const touch of e.changedTouches)activeSparkleTouches.delete(touch.identifier)};
document.addEventListener("touchend",stopSparkleTouch,{passive:true});
document.addEventListener("touchcancel",stopSparkleTouch,{passive:true});
$("requestedDeliveryDate")?.addEventListener('change',event=>{requestedDeliveryDate=event.target.value||'';renderCart();});
$("appointmentClose").onclick=closeAppointmentForm;
$("appointmentModal").addEventListener("click",event=>{if(event.target.id==="appointmentModal")closeAppointmentForm()});
$("appointmentForm").addEventListener("submit",submitAppointmentRequest);$("appointmentServices").addEventListener("click",event=>{const button=event.target.closest("[data-appointment-service]");if(button)selectAppointmentService(button.dataset.appointmentService);});
$("appointmentDate")?.addEventListener("change",loadAppointmentSlots);
$("appointmentForm")?.elements.customer_phone?.addEventListener("blur",()=>{if($("appointmentDate")?.value)loadAppointmentSlots();});
$("quickViewBody").addEventListener("click",event=>{const button=event.target.closest("[data-appointment-service]");if(button)openAppointmentForm(button.dataset.appointmentService)});$("productsContainer").addEventListener("click",event=>{const button=event.target.closest("[data-appointment-product]");if(button){event.preventDefault();event.stopPropagation();openAppointmentForDesign(button.dataset.appointmentProduct);}});$("quickViewBody").addEventListener("click",event=>{const button=event.target.closest("[data-appointment-design]");if(button)openAppointmentForDesign(button.dataset.appointmentDesign);});
$("whatsappBtn").onclick=invoice;$("trackOrderForm")?.addEventListener("submit",e=>{e.preventDefault();trackOrder()});document.querySelectorAll("[data-track-mode]").forEach(button=>button.addEventListener("click",()=>setTrackingMode(button.dataset.trackMode)));$("closeInvoice").onclick=()=>$("invoiceModal").classList.remove("open");$("shareInvoice").onclick=share;$("invoiceModal").onclick=e=>{if(e.target.id==="invoiceModal")$("invoiceModal").classList.remove("open")};$("productSearch").oninput=renderProducts;$("currentYear").textContent=new Date().getFullYear();load();
