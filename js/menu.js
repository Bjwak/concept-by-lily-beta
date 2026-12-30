import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const supabase=createClient("https://lljlmyshxijzuzyzafxa.supabase.co","sb_publishable_Tn9HC6_IA7wrlEmiFS7Beg_KHQd0alK");
import { resolvePublicBusiness, publicBusinessUrl } from "./public-business.js?v=20261229-onboarding-industries-02";

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
let business=null,store=null,settings={},menu={},dishes=[],activeCategory="all",galleryImages=[],galleryIndex=0;
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const imageUrl=path=>{const value=String(path||"").trim();if(!value)return "";if(/^https?:/i.test(value))return value;return supabase.storage.from("product-images").getPublicUrl(value).data?.publicUrl||"";};
const money=(value,currency="NIO")=>{try{return new Intl.NumberFormat("es-NI",{style:"currency",currency}).format(Number(value||0));}catch{return "C$ "+Number(value||0).toFixed(2);}};
function setTheme(){
 const theme=menu.theme||{};
 const root=document.documentElement;
 const colors={paper:theme.paper||"#f7f3ed",ink:theme.ink||"#342820",muted:theme.muted||"#85766a",line:theme.line||"#e8ddd0",accent:theme.accent||"#9b7054",surface:theme.surface||"#fffdf9"};
 Object.entries(colors).forEach(([key,value])=>root.style.setProperty("--menu-"+key,value));
 root.style.setProperty("--menu-heading-font",theme.font==="classic"?"Georgia,serif":"'Playfair Display',Georgia,serif");
 root.style.setProperty("--menu-body-font",theme.font==="classic"?"Georgia,serif":"'DM Sans',Arial,sans-serif");
}
function setIdentity(){
 const name=store.name||business.businessName;
 $("menuBusinessName").textContent=name;
 $("menuFooterName").textContent=name;
 document.title=name+" | Menú";
 $("menuBrand").href=publicBusinessUrl("./",{},business);
 if(business.logoUrl){$("menuLogo").src=business.logoUrl;$("menuLogo").alt="Logo de "+name;$("menuLogo").hidden=false;}
 const contact=String(settings.whatsapp_number||menu.whatsapp_number||"").replace(/\D/g,"");
 if(menu.show_contact!==false&&contact){$("menuContact").href="https://wa.me/"+contact;$("menuContact").hidden=false;}
 $("menuTitle").textContent=menu.title||"Nuestra carta";
 $("menuSubtitle").textContent=menu.subtitle||"Una selección de sabores preparados para compartir.";
 $("menuEyebrow").textContent=menu.eyebrow||"COCINA HECHA PARA DISFRUTAR";
 $("menuIntroNote").textContent=menu.note||"FRESCO · DELICIOSO · HECHO CON CARIÑO";
 $("menuSearchWrap").hidden=menu.show_search===false;
 $("menuCategories").hidden=menu.show_categories===false;
 $("menuFooter").hidden=menu.show_footer===false;
}
function renderCategories(){
 const categories=[...new Map(dishes.map(d=>[d.category_id||"uncategorized",{id:d.category_id||"uncategorized",name:d.category?.name||"Nuestra carta"}])).values()];
 $("menuCategories").innerHTML=[{id:"all",name:"Toda la carta"},...categories].map(category=>'<button type="button" class="menu-category '+(activeCategory===category.id?"active":"")+'" data-category="'+esc(category.id)+'">'+esc(category.name)+'</button>').join("");
 $("menuCategories").querySelectorAll("[data-category]").forEach(button=>button.addEventListener("click",()=>{activeCategory=button.dataset.category;renderCategories();renderDishes();}));
}
function renderDishes(){
 const query=String($("menuSearch").value||"").trim().toLocaleLowerCase("es");
 const filtered=dishes.filter(dish=>(activeCategory==="all"||(dish.category_id||"uncategorized")===activeCategory)&&(!query||(dish.name+" "+(dish.description||"")+" "+(dish.category?.name||"")).toLocaleLowerCase("es").includes(query)));
 const groups=new Map();
 filtered.forEach(dish=>{const id=dish.category_id||"uncategorized";if(!groups.has(id))groups.set(id,{name:dish.category?.name||"Nuestra carta",items:[]});groups.get(id).items.push(dish);});
 if(!filtered.length){$("menuDishes").classList.toggle("layout-columns",menu.layout==="columns");$("menuDishes").innerHTML='<div class="menu-empty"><h2>No encontramos platillos</h2><p>Prueba con otra búsqueda o categoría.</p></div>';return;}
 const columns=menu.layout==="columns";
 $("menuDishes").classList.toggle("layout-columns",columns);
 $("menuDishes").innerHTML=[...groups.entries()].map(([id,group])=>'<section class="menu-category-section"><header class="menu-section-heading"><small>'+(columns?'CATEGORÍA':'DE NUESTRA COCINA')+'</small><h2>'+esc(group.name)+'</h2></header><div class="menu-dish-list">'+group.items.map(dish=>{
  const images=dish.images||[],cover=images.find(image=>image.is_catalog_cover)||images.find(image=>image.is_primary)||images[0],available=dish.sale_mode==="made_to_order"||dish.stock>0;
  const photo=menu.show_photos!==false&&cover?'<span class="menu-dish-photo"><img src="'+esc(imageUrl(cover.image_path))+'" alt="" loading="lazy"></span>':'';
  const description=menu.show_descriptions!==false&&dish.description?'<span class="menu-dish-description">'+esc(dish.description)+'</span>':'';
  const price=menu.show_prices!==false?'<span class="menu-dish-price">'+money(dish.price,dish.currency||settings.currency_code||"NIO")+'</span>':'';
  const availability=menu.show_availability===true&&!available?'<span class="menu-dish-unavailable">No disponible</span>':'';
  return '<button class="menu-dish '+(photo?"has-photo":"no-photo")+'" type="button" data-dish="'+esc(dish.id)+'" aria-label="Ver fotografías de '+esc(dish.name)+'">'+photo+'<span class="menu-dish-copy"><strong>'+esc(dish.name)+'</strong>'+description+availability+'</span>'+price+'</button>';
 }).join("")+'</div></section>').join("");
 $("menuDishes").querySelectorAll("[data-dish]").forEach(button=>button.addEventListener("click",()=>openGallery(button.dataset.dish)));
}
function openGallery(id){
 const dish=dishes.find(item=>item.id===id);if(!dish)return;
 galleryImages=(dish.images||[]).filter(image=>imageUrl(image.image_path));
 if(!galleryImages.length)return;
 galleryIndex=0;$("galleryDishName").textContent=dish.name;$("dishGallery").hidden=false;document.body.classList.add("gallery-open");renderGalleryImage();
}
function renderGalleryImage(){
 const image=galleryImages[galleryIndex];$("galleryImage").src=imageUrl(image.image_path);$("galleryImage").alt=$("galleryDishName").textContent;$("galleryCounter").textContent=(galleryIndex+1)+" / "+galleryImages.length;
 $("galleryPrevious").hidden=galleryImages.length<2;$("galleryNext").hidden=galleryImages.length<2;
}
function closeGallery(){$("dishGallery").hidden=true;document.body.classList.remove("gallery-open");$("galleryImage").removeAttribute("src");}
function galleryStep(delta){if(!galleryImages.length)return;galleryIndex=(galleryIndex+delta+galleryImages.length)%galleryImages.length;renderGalleryImage();}
async function load(){
 try{
  business=await resolvePublicBusiness(supabase);
  const slug=params.get("tienda");
  if(!slug)throw new Error("Selecciona una tienda para consultar su menú.");
  const {data:storeRow,error:storeError}=await supabase.from("stores").select("id,name,slug,is_active,catalog_enabled").eq("business_id",business.businessId).eq("slug",slug).eq("is_active",true).maybeSingle();
  if(storeError)throw storeError;if(!storeRow||storeRow.catalog_enabled===false)throw new Error("Este menú no está disponible.");
  store=storeRow;
  const {data:settingsRow,error:settingsError}=await supabase.from("store_settings").select("settings").eq("store_id",store.id).maybeSingle();
  if(settingsError)throw settingsError;
  settings=settingsRow?.settings||{};
  if(settings.presentation_mode!=="menu"){location.replace(publicBusinessUrl("catalogo/index.html",{tienda:store.slug},business));return;}
  menu=settings.menu&&typeof settings.menu==="object"?settings.menu:{};
  setTheme();setIdentity();
  const [productsResult,categoriesResult]=await Promise.all([
   supabase.from("products").select("id,category_id,name,description,price,currency,sale_mode,minimum_preparation_days,is_active,is_archived").eq("store_id",store.id).eq("is_active",true).eq("is_archived",false).order("name"),
   supabase.from("categories").select("id,name,slug").eq("store_id",store.id).eq("is_active",true).order("name")
  ]);
  if(productsResult.error)throw productsResult.error;if(categoriesResult.error)throw categoriesResult.error;
  const products=productsResult.data||[],ids=products.map(product=>product.id),categoryMap=new Map((categoriesResult.data||[]).map(category=>[category.id,category]));
  let variants=[],images=[];
  if(ids.length){
   const [variantResult,imageResult]=await Promise.all([
    supabase.from("product_variants").select("product_id,stock,is_active").in("product_id",ids).eq("is_active",true),
    supabase.from("product_images").select("id,product_id,image_path,is_primary,is_catalog_cover,sort_order,is_active").in("product_id",ids).eq("is_active",true).order("sort_order")
   ]);
   if(variantResult.error)throw variantResult.error;if(imageResult.error)throw imageResult.error;
   variants=variantResult.data||[];images=imageResult.data||[];
  }
  const stockByProduct=new Map();variants.forEach(variant=>stockByProduct.set(variant.product_id,(stockByProduct.get(variant.product_id)||0)+Math.max(0,Number(variant.stock)||0)));
  const imagesByProduct=new Map();images.forEach(image=>{if(!imagesByProduct.has(image.product_id))imagesByProduct.set(image.product_id,[]);imagesByProduct.get(image.product_id).push(image);});
  dishes=products.map(product=>({...product,category:categoryMap.get(product.category_id)||null,stock:stockByProduct.get(product.id)||0,images:imagesByProduct.get(product.id)||[]})).filter(dish=>menu.show_unavailable!==false||dish.sale_mode==="made_to_order"||dish.stock>0);
  renderCategories();renderDishes();
  $("menuSearch").addEventListener("input",renderDishes);
 }catch(error){console.error(error);$("menuDishes").innerHTML='<div class="menu-empty"><h2>No pudimos cargar el menú</h2><p>'+esc(error.message||"Intenta nuevamente más tarde.")+'</p></div>';}
}
$("galleryClose").addEventListener("click",closeGallery);
$("galleryPrevious").addEventListener("click",()=>galleryStep(-1));
$("galleryNext").addEventListener("click",()=>galleryStep(1));
$("dishGallery").addEventListener("click",event=>{if(event.target===$("dishGallery"))closeGallery();});
document.addEventListener("keydown",event=>{if(event.key==="Escape")closeGallery();if(!$("dishGallery").hidden&&event.key==="ArrowLeft")galleryStep(-1);if(!$("dishGallery").hidden&&event.key==="ArrowRight")galleryStep(1);});
load();
