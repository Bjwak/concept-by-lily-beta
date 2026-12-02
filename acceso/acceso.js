import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { resolvePublicBusiness, publicBusinessUrl, applyPublicBusinessIdentity } from "../js/public-business.js?v=20261202-tenant-settings-08";
const supabase=createClient("https://lljlmyshxijzuzyzafxa.supabase.co","sb_publishable_Tn9HC6_IA7wrlEmiFS7Beg_KHQd0alK");
(() => {
 const params=new URLSearchParams(window.location.search),slug=params.get("tienda"),productId=params.get("producto");
 if(!slug){window.location.replace("../");return;}
 let businessContext=null;
 const CUSTOMER_KEY=()=> "omniraReturningCustomer:"+businessContext.businessId;
 const catalogUrl=new URL("../catalogo/index.html",window.location.href);
 if(params.get("negocio"))catalogUrl.searchParams.set("negocio",params.get("negocio"));
 catalogUrl.searchParams.set("tienda",slug);
 if(productId)catalogUrl.searchParams.set("producto",productId);
 const publicCatalogUrl=new URL(catalogUrl.href);
 const safeOpenWhatsApp=async()=>{
  businessContext=await resolvePublicBusiness(supabase);
  applyPublicBusinessIdentity(businessContext);
  catalogUrl.searchParams.set("negocio",businessContext.businessSlug);
  publicCatalogUrl.searchParams.set("negocio",businessContext.businessSlug);
  const {data:store,error}=await supabase.from("stores").select("id,name,slug,is_active,catalog_enabled").eq("business_id",businessContext.businessId).eq("slug",slug).eq("is_active",true).eq("catalog_enabled",true).maybeSingle();
  if(error||!store){window.location.replace(publicBusinessUrl("./",{},businessContext));return;}
  const {data:settings}=await supabase.from("store_settings").select("settings").eq("store_id",store.id).maybeSingle();
  const number=String(settings?.settings?.whatsapp_number||"").replace(/\D/g,"");
  document.getElementById("store-name").textContent=store.name;
  document.getElementById("returning-button").href=catalogUrl.href;
  document.getElementById("current-year").textContent=new Date().getFullYear();
  if(localStorage.getItem(CUSTOMER_KEY())==="true"){window.location.replace(catalogUrl.href);return;}
  const firstTimeButton=document.getElementById("first-time-button");
  const firstTimeCard=firstTimeButton.closest(".first-time");
  const firstTimeTitle=firstTimeCard?.querySelector("h2");
  const firstTimeDescription=firstTimeCard?.querySelector("p");
  const note=document.getElementById("whatsapp-note");
  if(number){
   firstTimeButton.textContent="Continuar por WhatsApp";
   firstTimeButton.addEventListener("click",()=>{
    const message=["¡Hola! Estoy visitando "+businessContext.businessName+" y quiero conocer sus productos.","","Me interesa la colección: "+store.name+".","Enlace del catálogo: "+publicCatalogUrl.href].join("\n");
    window.open("https://wa.me/"+number+"?text="+encodeURIComponent(message),"_blank","noopener,noreferrer");
    note.textContent="WhatsApp se abrió en otra pestaña. Pulsa Enviar y luego regresa aquí para entrar al catálogo.";
   });
  }else{
   if(firstTimeTitle)firstTimeTitle.textContent="Continuar al catálogo";
   if(firstTimeDescription)firstTimeDescription.textContent="Este negocio todavía no ha configurado un número de WhatsApp para contacto.";
   firstTimeButton.textContent="Ir al catálogo";
   firstTimeButton.addEventListener("click",()=>{localStorage.setItem(CUSTOMER_KEY(),"true");window.location.href=catalogUrl.href;});
   note.textContent="Puedes explorar los productos disponibles directamente en el catálogo.";
  }
  const footerDescription=document.querySelector(".site-footer p");
  if(footerDescription)footerDescription.textContent="Explora los productos de "+businessContext.businessName+" en "+store.name+".";
  const footerCopyright=document.querySelector(".site-footer small");
  if(footerCopyright)footerCopyright.textContent="© "+new Date().getFullYear()+" "+businessContext.businessName+". Todos los derechos reservados.";
  document.getElementById("returning-button").addEventListener("click",event=>{event.preventDefault();localStorage.setItem(CUSTOMER_KEY(),"true");window.location.href=catalogUrl.href;});
 };
 safeOpenWhatsApp().catch(error=>{console.error(error);document.getElementById("store-name").textContent="No se pudo cargar esta tienda.";});
})();