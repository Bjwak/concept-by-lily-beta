import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { resolvePublicBusiness, publicBusinessUrl, applyPublicBusinessIdentity } from "./public-business.js?v=20261229-onboarding-industries-02";
import { syncPublicActivitiesLink } from "./public-activities.js?v=20261216-public-activities-01";
import { APPROVED_STATIC_TEMPLATES } from "./homepage-static-templates.js?v=20261219-preview-canvas-contrast-activities-01";

const supabase = createClient(
  "https://lljlmyshxijzuzyzafxa.supabase.co",
  "sb_publishable_Tn9HC6_IA7wrlEmiFS7Beg_KHQd0alK"
);

let STORE_LINKS = {};
let storeRows = [];
let activeStoreIds = null;
let configuredHomepageStoreIds = new Set();
let homepageSettings = null;
let publicBusinessContext = null;

const HOME_PALETTES = {"lily_signature":{"paper":"#fffaf5","ink":"#49343f","muted":"#846f78","accent":"#d78aa5","deep":"#6b4a5a","soft":"#f7dce7","line":"#eadde1","header":"#6b4a5a","footer":"#f7e9ed","cardStart":"#f4c8d8","cardEnd":"#d98aa7","heroStart":"#fffaf5","heroEnd":"#f9eaf0","closing":"#f7e9ed"},"rose_garden":{"paper":"#fff7f8","ink":"#512f40","muted":"#866777","accent":"#d97d9b","deep":"#8d3e60","soft":"#f8dce6","line":"#efd6df","header":"#7b3d59","footer":"#f8e7ed","cardStart":"#f1b7ca","cardEnd":"#c96d8e","heroStart":"#fff7f8","heroEnd":"#f8e0e9","closing":"#f8e7ed"},"sage_cream":{"paper":"#faf8f0","ink":"#35483d","muted":"#7a887c","accent":"#a9bda8","deep":"#526e5c","soft":"#e8eee3","line":"#dfe6d9","header":"#425b4b","footer":"#e8eee3","cardStart":"#c6d5c1","cardEnd":"#718d78","heroStart":"#faf8f0","heroEnd":"#e8eee3","closing":"#e8eee3"},"midnight_lilac":{"paper":"#f7f5f9","ink":"#302b3d","muted":"#777185","accent":"#b9a8d4","deep":"#4e4268","soft":"#e8e0f2","line":"#e0d9ea","header":"#342c45","footer":"#e8e0f2","cardStart":"#c9bce0","cardEnd":"#76658f","heroStart":"#f7f5f9","heroEnd":"#e8e0f2","closing":"#e8e0f2"},"cocoa_blush":{"paper":"#fbf5ef","ink":"#4a332d","muted":"#8c756b","accent":"#c99684","deep":"#745044","soft":"#f0dfd5","line":"#e9d9ce","header":"#65483e","footer":"#f0dfd5","cardStart":"#e4b9a8","cardEnd":"#a87560","heroStart":"#fbf5ef","heroEnd":"#f0dfd5","closing":"#f0dfd5"}};
function renderPublicBrandName(node, value, config = {}) {
  if (!node) return;
  const words = String(value ?? '').trim().split(/\s+/).filter(Boolean);
  node.replaceChildren();
  const separated = config.brand_color_mode === 'separated';
  const colors = Array.isArray(config.brand_word_colors) ? config.brand_word_colors : [];
  const first = /^#[0-9a-f]{6}$/i.test(config.brand_color_one || '') ? config.brand_color_one : '#ffffff';
  const second = /^#[0-9a-f]{6}$/i.test(config.brand_color_two || '') ? config.brand_color_two : '#d78aa5';
  const byIndex = words.findIndex(word => word.toLowerCase() === 'by');
  words.forEach((word, index) => {
    const span = document.createElement('span');
    span.className = 'brand-word';
    span.textContent = word;
    if (byIndex >= 0 && index >= byIndex) span.style.fontStyle = 'italic';
    if (separated) span.style.color = Number(colors[index]) === 2 ? second : first;
    node.append(span, document.createTextNode(index < words.length - 1 ? ' ' : ''));
  });
}

const GENERIC_HOME_PALETTE = {paper:'#fbf8f6',ink:'#34363b',muted:'#73777f',accent:'#b6a1c8',deep:'#5a4a68',soft:'#ece6f1',line:'#e4dde8',header:'#4c4058',footer:'#f0ecf4',cardStart:'#d8cce5',cardEnd:'#9f8ab8',heroStart:'#fbf8f6',heroEnd:'#f0ecf4',closing:'#f0ecf4'};

// Only these approved compositions may be selected or previewed.
// Their actual layouts live in homepage-static-templates.js (Restaurant keeps
// its approved dedicated renderer below); no generic color-swapped shell presets.
const APPROVED_PUBLIC_TEMPLATE_IDS = new Set(["original", "restaurant", "hardware", "fashion", "home", "nails", "streaming"]);
const APPROVED_TEMPLATE_FOOTER_DEFAULTS = {
  restaurant: "Preparamos cada pedido con atención y buenos ingredientes.",
  hardware: "Suministros, herramientas y materiales para profesionales y hogares.",
  fashion: "Moda, accesorios y belleza para expresar tu estilo.",
  home: "Muebles, decoración y complementos para vivir cada espacio.",
  nails: "Diseños de uñas, nail art y sets personalizados para expresar tu estilo.",
  streaming: "Plataformas digitales, suscripciones y atención personalizada para encontrar un perfil disponible."
};

async function loadHomepageSettings() {
  const [homepageResult, businessIdentityResult] = await Promise.all([
    supabase.from("homepage_settings").select("settings").eq("business_id", publicBusinessContext.businessId).maybeSingle(),
    supabase.from("businesses").select("logo_url").eq("id", publicBusinessContext.businessId).maybeSingle()
  ]);
  const { data, error } = homepageResult;
  if (businessIdentityResult.error) console.warn("No se pudo cargar el logo del negocio:", businessIdentityResult.error.message);
  publicBusinessContext.logoUrl = businessIdentityResult.data?.logo_url || publicBusinessContext?.logoUrl || "";
  if (error) {
    console.warn("No se pudo cargar la configuración de la portada:", error.message);
    homepageSettings = null;
  } else {
    homepageSettings = data?.settings || null;
  }
  const isTemplatePreview = new URLSearchParams(window.location.search).get("modo_vista_previa") === "1";
  if (homepageSettings?.homepage_enabled === false && !isTemplatePreview) {
    const { data: directStores, error: storeError } = await supabase.from("stores")
      .select("slug").eq("business_id", publicBusinessContext.businessId).eq("is_active", true).eq("catalog_enabled", true).order("homepage_order");
    if (!storeError) {
      // Mantener siempre el negocio activo al saltar la portada deshabilitada.
      // Sin este parámetro, el catálogo cae en el negocio legado (Concept By Lily).
      const target = directStores?.length === 1 ? { tienda: directStores[0].slug } : {};
      window.location.replace(publicBusinessUrl("catalogo/index.html", target, publicBusinessContext));
      return;
    }
  }
  applyHomepageSettings();
}

const PUBLIC_TEMPLATE_COPY = {
  restaurant: { nav:["Menú","Especialidades","Nosotros","Contacto","RESERVAR ↗"], heroEyebrow:"COCINA DE TEMPORADA · DESDE 1998", heroTitle:"Una mesa llena de buenos momentos.", heroDescription:"Ingredientes frescos, recetas con historia y platos preparados para compartir. Descubre una experiencia que empieza con el primer bocado.", heroCta:"Explorar el menú", heroNote:"DE NUESTRA COCINA", collectionsEyebrow:"DE NUESTRA COCINA", collectionsTitle:"Favoritos de la casa", collectionsAside:"VER TODO EL MENÚ ↗", newEyebrow:"RECIÉN SALIDO", newTitle:"Favoritos de la casa", newAside:"Descubre lo más reciente.", closing:"La buena comida siempre sabe mejor compartida." }
};;

function renderStaticPublicTemplate(template, config = {}) {
  if (template === "original" || !APPROVED_PUBLIC_TEMPLATE_IDS.has(template)) return;
  const main = document.querySelector("main");
  if (!main) return;

  // Restaurante conserva exactamente su renderizador público actual.
  if (template === "restaurant") {
    const copy = { ...PUBLIC_TEMPLATE_COPY[template], nav: [...PUBLIC_TEMPLATE_COPY[template].nav] };
    const templateContent = config.template_content || {};
    const navFieldPrefix = "template_" + template + "_nav_";
    copy.nav = copy.nav.map((value,index) => templateContent[navFieldPrefix + (index + 1)] ?? value);
    if (typeof templateContent.template_restaurant_reserve === "string") copy.nav[4] = templateContent.template_restaurant_reserve;
    const heroCopy = '<div class="template-hero-copy"><p class="eyebrow" id="hero-eyebrow">' + copy.heroEyebrow + '</p><h1 id="intro-title">' + copy.heroTitle + '</h1><p class="intro-copy" id="hero-description">' + copy.heroDescription + '</p><a class="primary-link" id="hero-cta" href="#colecciones">' + copy.heroCta + ' <span aria-hidden="true">↗</span></a><span class="template-hero-note" id="hero-note">' + copy.heroNote + '</span></div>';
    main.innerHTML = '<section class="template-restaurant-hero" data-home-section="hero">' + heroCopy + '<div class="template-hero-photo restaurant-photo" role="img" aria-label="Interior de restaurante"></div></section><section class="restaurant-menu" id="colecciones" aria-labelledby="collections-title" data-home-section="collections"><div class="dish-heading"><div><p class="eyebrow" id="collections-eyebrow">DE NUESTRA COCINA</p><h2 id="collections-title">Favoritos de la casa</h2></div><p class="section-aside" id="collectionsAside">Una selección preparada para compartir.</p></div><p id="newProductsMessage" class="restaurant-menu-message" role="status">Estamos preparando el menú…</p><div id="newProducts" class="restaurant-dish-grid" aria-live="polite"></div></section>';
    const nav = document.querySelector(".site-header .main-nav");
    if (nav) nav.innerHTML = '<a href="#colecciones">' + copy.nav[0] + '</a><a href="#colecciones">' + copy.nav[1] + '</a><a href="#contacto">' + copy.nav[2] + '</a><a href="#contacto">' + copy.nav[3] + '</a><a class="restaurant-reserve-link" href="#colecciones">' + copy.nav[4] + '</a><a class="omnira-activity-nav-link" data-omnira-activities-link href="#" hidden>Actividades</a>';
    const publicTemplateLinks = config.template_links || {};
    const publicLinkKeys = ["template_restaurant_nav_link_1","template_restaurant_nav_link_2","template_restaurant_nav_link_3","template_restaurant_nav_link_4","template_restaurant_reserve_link"];
    nav?.querySelectorAll("a").forEach((link,index) => {
      const value = String(publicTemplateLinks[publicLinkKeys[index]] || "").trim();
      if (/^(https?:|mailto:|tel:|#|\/|\.\/)/i.test(value)) link.href = value;
    });
    const heroLinkValue = String(publicTemplateLinks.template_restaurant_hero_link || "").trim();
    const heroLink = main.querySelector(".primary-link");
    if (heroLink && /^(https?:|mailto:|tel:|#|\/|\.\/)/i.test(heroLinkValue)) heroLink.href = heroLinkValue;
    return;
  }

  const markup = APPROVED_STATIC_TEMPLATES[template];
  if (!markup) return;
  const oldHeader = document.querySelector(".site-header");
  const oldFooter = document.querySelector(".site-footer");
  // Las plantillas editoriales ya incluyen su propio encabezado y pie.
  // El CSS de cada diseño puede redefinir display en .site-header/.site-footer,
  // por lo que el atributo hidden por sí solo no basta para ocultar el shell genérico.
  if (oldHeader) {
    oldHeader.hidden = true;
    oldHeader.style.setProperty("display", "none", "important");
    oldHeader.setAttribute("aria-hidden", "true");
  }
  if (oldFooter) {
    oldFooter.hidden = true;
    oldFooter.style.setProperty("display", "none", "important");
    oldFooter.setAttribute("aria-hidden", "true");
  }
  main.classList.add("approved-template-host");
  main.innerHTML = '<div class="approved-homepage-template site ' + template + '">' + markup + '</div>';

  const root = main.querySelector(".approved-homepage-template");
  const content = config.template_content || {};
  const brandSelectors = {
    hardware: ".headmain .brand",
    fashion: ".masthead .brand",
    home: ".header .brand",
    nails: ".nails-header .brand",
    streaming: ".streaming-masthead .brand"
  };
  const brand = root.querySelector(brandSelectors[template]);
  if (brand) {
    const defaultBrand = brand.textContent.trim();
    brand.textContent = "";
    const label = document.createElement("span");
    label.dataset.publicTemplateBrandText = "true";
    label.textContent = String(config.shared_brand_name || config.brand_name || publicBusinessContext?.businessName || defaultBrand);
    brand.appendChild(label);
    brand.dataset.logoPosition = ["left","center","right"].includes(config.logo_position) ? config.logo_position : ({ hardware:"left", fashion:"center", home:"left" }[template] || "left");
    brand.dataset.logoSize = ["small","medium","large"].includes(config.logo_size) ? config.logo_size : "medium";

    // No crear un <img> vacío ni mostrar un alt-text si esta plantilla no tiene logo.
    const logoPath = String(config.shared_logo_image_path ?? config.logo_image_path ?? publicBusinessContext?.logoUrl ?? "").trim();
    const logoUrl = /^https?:\/\//i.test(logoPath) ? logoPath : (logoPath ? imageUrl(logoPath) : "");
    if (logoUrl) {
      const image = document.createElement("img");
      image.dataset.publicTemplateLogo = "true";
      image.alt = "";
      image.hidden = true;
      image.addEventListener("error", () => {
        image.remove();
        brand.classList.remove("has-custom-logo");
        label.hidden = false;
      }, { once: true });
      image.addEventListener("load", () => {
        image.hidden = false;
        label.hidden = config.logo_mode === "image_only";
      }, { once: true });
      brand.prepend(image);
      image.src = logoUrl;
      brand.classList.add("has-custom-logo");
    } else {
      brand.classList.remove("has-custom-logo");
      label.hidden = false;
    }
  }

  const textFields = {
    hardware: [
      [".utility .wrap span:nth-child(1)","template_hardware_utility_1"],[".utility .wrap span:nth-child(2)","template_hardware_utility_2"],
      [".headmain .search","template_hardware_search"],[".headmain .account","template_hardware_account"],
      ...Array.from({length:5},(_,i)=>[".departments a:nth-child("+(i+1)+")","template_hardware_nav_"+(i+1)]),
      [".promo-copy .eyebrow","template_hardware_hero_eyebrow"],[".promo-copy h1","template_hardware_hero_title"],[".promo-copy p","template_hardware_hero_description"],[".promo-copy .btn","template_hardware_hero_cta"],
      [".sidecats strong","template_hardware_categories_title"],...Array.from({length:7},(_,i)=>[".sidecats a:nth-of-type("+(i+1)+")","template_hardware_category_"+(i+1)]),
      [".products-head h2","template_hardware_products_title"],[".products-head .eyebrow","template_hardware_products_link"],
      ...Array.from({length:3},(_,i)=>[[".product:nth-child("+(i+1)+") small","template_hardware_product_"+(i+1)+"_category"],[".product:nth-child("+(i+1)+") b","template_hardware_product_"+(i+1)+"_title"],[".product:nth-child("+(i+1)+") strong","template_hardware_product_"+(i+1)+"_price"]]).flat()
    ],
    fashion: [
      ...Array.from({length:4},(_,i)=>[".masthead .navlinks a:nth-child("+(i+1)+")","template_fashion_nav_"+(i+1)]),
      [".editorial-copy .eyebrow","template_fashion_hero_eyebrow"],[".editorial-copy h1","template_fashion_hero_title"],[".editorial-copy p","template_fashion_hero_description"],[".editorial-copy .btn","template_fashion_hero_cta"],
      [".collection-intro .eyebrow","template_fashion_collection_eyebrow"],[".collection-intro h2","template_fashion_collection_title"],
      ...Array.from({length:3},(_,i)=>[".look:nth-child("+(i+1)+") span","template_fashion_look_"+(i+1)])
    ],
    home: [
      ...Array.from({length:4},(_,i)=>[".header .navlinks a:nth-child("+(i+1)+")","template_home_nav_"+(i+1)]),
      [".header > b","template_home_header_action"],[".hero-copy .eyebrow","template_home_hero_eyebrow"],[".hero-copy h1","template_home_hero_title"],[".hero-copy p","template_home_hero_description"],[".hero-copy .btn","template_home_hero_cta"],
      [".room-title .eyebrow","template_home_room_eyebrow"],[".room-title h2","template_home_room_title"],
      ...Array.from({length:4},(_,i)=>[".room:nth-child("+(i+1)+")","template_home_room_"+(i+1)])
    ],
    nails: [...Array.from({length:4},(_,i)=>[".nails-nav a:nth-child("+(i+1)+")","template_nails_nav_"+(i+1)]),[".nails-hero-copy .eyebrow","template_nails_hero_eyebrow"],[".nails-hero-copy h1","template_nails_hero_title"],[".nails-hero-copy p","template_nails_hero_description"],[".nails-hero-copy .btn","template_nails_hero_cta"],[".nails-gallery-heading .eyebrow","template_nails_gallery_eyebrow"],[".nails-gallery-heading h2","template_nails_gallery_title"],...Array.from({length:6},(_,i)=>[".nail-work:nth-child("+(i+1)+") span","template_nails_work_"+(i+1)])],
    streaming: [...Array.from({length:4},(_,i)=>[".streaming-nav a:nth-child("+(i+1)+")","template_streaming_nav_"+(i+1)]),[".streaming-home-copy .eyebrow","template_streaming_hero_eyebrow"],[".streaming-home-copy h1","template_streaming_hero_title"],[".streaming-home-copy p","template_streaming_hero_description"],[".streaming-home-cta","template_streaming_hero_cta"],[".streaming-home-benefits .eyebrow","template_streaming_benefits_eyebrow"],[".streaming-home-benefits h2","template_streaming_benefits_title"],...Array.from({length:3},(_,i)=>[[".streaming-home-cards article:nth-child("+(i+1)+") strong","template_streaming_card_"+(i+1)+"_title"],[".streaming-home-cards article:nth-child("+(i+1)+") p","template_streaming_card_"+(i+1)+"_description"]]).flat(),[".streaming-home-contact h2","template_streaming_contact_title"],[".streaming-home-contact p","template_streaming_contact_description"]]
  };
  for (const [selector,key] of textFields[template] || []) {
    const node = root.querySelector(selector);
    if (node && typeof content[key] === "string") node.textContent = content[key];
  }

  const linkFields = {
    hardware: [...Array.from({length:5},(_,i)=>[".departments a:nth-child("+(i+1)+")","template_hardware_nav_link_"+(i+1)]),[".promo-copy .btn","template_hardware_hero_link"],...Array.from({length:7},(_,i)=>[".sidecats a:nth-of-type("+(i+1)+")","template_hardware_category_link_"+(i+1)]),[".products-head .eyebrow","template_hardware_catalog_link"]],
    fashion: [...Array.from({length:4},(_,i)=>[".masthead .navlinks a:nth-child("+(i+1)+")","template_fashion_nav_link_"+(i+1)]),[".editorial-copy .btn","template_fashion_hero_link"],...Array.from({length:3},(_,i)=>[".look:nth-child("+(i+1)+")","template_fashion_look_link_"+(i+1)])],
    home: [...Array.from({length:4},(_,i)=>[".header .navlinks a:nth-child("+(i+1)+")","template_home_nav_link_"+(i+1)]),[".hero-copy .btn","template_home_hero_link"],...Array.from({length:4},(_,i)=>[".room:nth-child("+(i+1)+")","template_home_room_link_"+(i+1)])],
    nails: [...Array.from({length:4},(_,i)=>[".nails-nav a:nth-child("+(i+1)+")","template_nails_nav_link_"+(i+1)]),[".nails-hero-copy .btn","template_nails_hero_link"],...Array.from({length:6},(_,i)=>[".nail-work:nth-child("+(i+1)+")","template_nails_work_link_"+(i+1)])],
    streaming: [...Array.from({length:4},(_,i)=>[".streaming-nav a:nth-child("+(i+1)+")","template_streaming_nav_link_"+(i+1)]),[".streaming-home-cta","template_streaming_hero_link"],[".streaming-home-contact a","template_streaming_contact_link"]]
  };
  for (const [selector,key] of linkFields[template] || []) {
    const node = root.querySelector(selector);
    const href = String(config.template_links?.[key] || "").trim();
    if (node && /^(https?:|mailto:|tel:|#|\/|\.\/)/i.test(href)) node.setAttribute("href", href);
  }
  if (template === "streaming") {
    const defaultCatalogUrl = publicBusinessUrl("streaming/index.html", {}, publicBusinessContext);
    if (defaultCatalogUrl) {
      root.querySelectorAll("[data-streaming-link]").forEach(node => {
        const field = node.dataset.templateLink;
        const custom = field ? String(config.template_links?.[field] || "").trim() : "";
        if (!custom) node.setAttribute("href", defaultCatalogUrl);
      });
    }
  }


  if (template === "fashion") {
    const categoryLinks = config.template_category_links || {};
    for (let index = 1; index <= 3; index++) {
      const mapping = categoryLinks["template_fashion_look_" + index];
      if (!mapping?.store_slug || !mapping?.category_slug) continue;
      const card = root.querySelector(".look:nth-child(" + index + ")");
      if (!card) continue;
      const categoryName = String(mapping.category_name || "").trim();
      const label = card.querySelector("span");
      if (label && categoryName) label.textContent = categoryName;
      const href = publicBusinessUrl("catalogo/index.html", {
        tienda: mapping.store_slug, categoria: mapping.category_slug
      }, publicBusinessContext);
      if (href) {
        card.setAttribute("href", href);
        card.setAttribute("aria-label", "Ver categoría " + (categoryName || "seleccionada"));
      }
    }
  }


  const imageFields = {
    hardware: [[".promo-photo","template_hardware_hero_image"],...Array.from({length:3},(_,i)=>[".product:nth-child("+(i+1)+") img","template_hardware_product_"+(i+1)+"_image"])],
    fashion: [[".editorial-photo","template_fashion_hero_image"],...Array.from({length:3},(_,i)=>[".look:nth-child("+(i+1)+")","template_fashion_look_"+(i+1)+"_image"])],
    home: [[".hero-photo","template_home_hero_image"],...Array.from({length:4},(_,i)=>[".room:nth-child("+(i+1)+")","template_home_room_"+(i+1)+"_image"])],
    nails: [[".nails-hero-photo","template_nails_hero_image"],...Array.from({length:6},(_,i)=>[".nail-work:nth-child("+(i+1)+")","template_nails_work_"+(i+1)+"_image"])]
  };
  for (const [selector,key] of imageFields[template] || []) {
    const node = root.querySelector(selector);
    const path = String(config.template_images?.[key] || "").trim();
    const url = path ? imageUrl(path) : "";
    if (node && url) {
      if (node.tagName === "IMG") node.src = url;
      else node.style.backgroundImage = 'url("' + url.replace(/"/g,"%22") + '")';
    }
  }
}
function renderHomepageSetupRequired() {
  document.body.dataset.homepageState = "setup-required";
  document.documentElement.dataset.homepageState = "setup-required";
  document.body.dataset.pageTemplate = "";
  document.documentElement.dataset.pageTemplate = "";
  document.body.removeAttribute("data-page-template");
  document.documentElement.removeAttribute("data-page-template");
  const header = document.querySelector(".site-header");
  const footer = document.querySelector(".site-footer");
  if (header) { header.hidden = true; header.style.setProperty("display","none","important"); header.setAttribute("aria-hidden","true"); }
  if (footer) { footer.hidden = true; footer.style.setProperty("display","none","important"); footer.setAttribute("aria-hidden","true"); }
  const main = document.querySelector("main");
  if (main) {
    main.innerHTML = '<section class="homepage-setup-required" role="status"><div><p class="eyebrow">PORTADA NO CONFIGURADA</p><h1>Esta tienda todavía no está publicada.</h1><p>El propietario debe seleccionar y configurar una plantilla aprobada antes de habilitar el enlace público.</p></div></section>';
  }
  document.body.classList.remove("homepage-config-loading");
}
function applyHomepageSettings() {
  const previewParams = new URLSearchParams(window.location.search);
  const requestedPreview = previewParams.get("plantilla_preview");
  const previewEnabled = previewParams.get("modo_vista_previa") === "1" && APPROVED_PUBLIC_TEMPLATE_IDS.has(String(requestedPreview || "").toLowerCase());
  const savedTemplate = String(homepageSettings?.page_template || "").trim().toLowerCase();
  if (!previewEnabled && (!homepageSettings || !APPROVED_PUBLIC_TEMPLATE_IDS.has(savedTemplate))) {
    renderHomepageSetupRequired();
    return;
  }
  let config = { ...(homepageSettings || {}) };
  const pageTemplate = previewEnabled ? String(requestedPreview).toLowerCase() : savedTemplate;
  const presetTemplate = pageTemplate !== "original";
  const savedDesignProfile = homepageSettings?.design_profiles?.[pageTemplate];
  if (presetTemplate && savedDesignProfile && typeof savedDesignProfile === "object") {
    config = { ...config, ...savedDesignProfile };
  }
  // Omnira Original is the canonical source for the shared brand name and logo.
  const originalProfile = homepageSettings?.design_profiles?.original || {};
  const sharedBrandName = String(homepageSettings?.shared_brand_name || originalProfile.brand_name || homepageSettings?.brand_name || publicBusinessContext?.businessName || "Tienda").trim();
  const sharedLogoPath = Object.prototype.hasOwnProperty.call(homepageSettings || {}, "shared_logo_image_path")
    ? homepageSettings.shared_logo_image_path
    : (originalProfile.logo_image_path ?? homepageSettings?.logo_image_path ?? publicBusinessContext?.logoUrl ?? null);
  const defaultBrandPositions = { original: ["left","center","right"].includes(originalProfile.logo_position) ? originalProfile.logo_position : "center", restaurant: "left", hardware: "left", fashion: "center", home: "left", nails: "center" };
  const savedBrandPositions = homepageSettings?.template_brand_positions || {};
  config.shared_brand_name = sharedBrandName;
  config.shared_logo_image_path = sharedLogoPath;
  const sharedLogoMode = homepageSettings?.shared_logo_mode === 'image_only' || homepageSettings?.logo_mode === 'image_only' || originalProfile.shared_logo_mode === 'image_only' || originalProfile.logo_mode === 'image_only' ? 'image_only' : 'with_name';
  config.shared_logo_mode = sharedLogoMode;
  config.logo_mode = sharedLogoMode;
  // La identidad de marca es compartida: cada plantilla usa los colores
  // originales de Omnira Original, aunque conserve su propia composición.
  for (const key of ["brand_color_mode","brand_color_one","brand_color_two","brand_word_colors","brand_symbol_color"]) {
    if (originalProfile[key] !== undefined) config[key] = originalProfile[key];
    else if (homepageSettings?.[key] !== undefined) config[key] = homepageSettings[key];
  }
  config.brand_name = sharedBrandName;
  config.logo_image_path = sharedLogoPath;
  config.logo_position = ["left","center","right"].includes(savedBrandPositions[pageTemplate]) ? savedBrandPositions[pageTemplate] : defaultBrandPositions[pageTemplate];
  // Cada perfil conserva su propia composición, paleta, imágenes y tamaño de logo.

  document.body.dataset.pageTemplate = pageTemplate;
  document.documentElement.dataset.pageTemplate = pageTemplate;
  if (presetTemplate) renderStaticPublicTemplate(pageTemplate, config);
  if (presetTemplate) {
    const templateHeroKey = 'template_' + pageTemplate + '_hero_image';
    const templateHeroPath = config.template_images?.[templateHeroKey] || '';
    const templateHero = document.querySelector('.template-hero-photo');
    if (templateHero && templateHeroPath) {
      const url = imageUrl(templateHeroPath);
      if (url) {
        templateHero.style.backgroundImage = 'linear-gradient(0deg,rgba(0,0,0,.08),rgba(0,0,0,.08)),url("' + url.replace(/"/g,'%22') + '")';
        templateHero.style.backgroundSize = 'cover';
        templateHero.style.backgroundPosition = 'center';
      }
    }
  }
  const palette = HOME_PALETTES[config.palette_id] || GENERIC_HOME_PALETTE;
  document.documentElement.dataset.homePalette = config.palette_id || "omnira_default";
  if (pageTemplate === "restaurant") {
    const luminance = color => { const channels = color.slice(1).match(/.{2}/g).map(part => parseInt(part,16)/255).map(value => value <= .04045 ? value/12.92 : Math.pow((value+.055)/1.055,2.4)); return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]; };
    const contrast = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
    const headerInk = contrast("#ffffff",palette.header) >= contrast(palette.ink,palette.header) ? "#ffffff" : palette.ink;
    const restaurantBackgroundMode = ["palette","uniform","custom"].includes(config.section_background_mode) ? config.section_background_mode : "palette";
    const restaurantHeroCustom = /^#[0-9a-f]{6}$/i.test(config.section_background_hero || "") ? config.section_background_hero : palette.heroStart;
    const restaurantContentCustom = /^#[0-9a-f]{6}$/i.test(config.section_background_content || "") ? config.section_background_content : palette.paper;
    const heroSurface = restaurantBackgroundMode === "custom" ? restaurantHeroCustom : (restaurantBackgroundMode === "uniform" ? palette.paper : "linear-gradient(135deg,"+palette.heroStart+","+palette.heroEnd+")");
    const contentSurface = restaurantBackgroundMode === "custom" ? restaurantContentCustom : palette.paper;
    const restaurantVars = { header:palette.header, headerInk, ink:palette.ink, muted:palette.muted, accent:palette.accent, deep:palette.deep, soft:palette.soft, line:palette.line, hero:heroSurface, content:contentSurface, footer:palette.footer };
    Object.entries(restaurantVars).forEach(([key,value]) => document.documentElement.style.setProperty("--restaurant-"+key,value));
  }
  Object.entries(palette).forEach(([key,value]) => document.documentElement.style.setProperty('--home-palette-'+key,value));
  const footerContrastSafe = (color, background, fallback, minimum = 4.5) => { const luminance = value => { if (!/^#[0-9a-f]{6}$/i.test(value || '')) return 0; const channels = value.slice(1).match(/.{2}/g).map(part => parseInt(part, 16) / 255).map(channel => channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4)); return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]; }; const foreground = luminance(color), backdrop = luminance(background); return /^#[0-9a-f]{6}$/i.test(color || '') && (Math.max(foreground, backdrop) + 0.05) / (Math.min(foreground, backdrop) + 0.05) >= minimum ? color : fallback; };
  const footerMode = config.footer_color_mode === 'custom' ? 'custom' : 'palette';
  const validColor = value => /^#[0-9a-f]{6}$/i.test(value || '');
  const footerColors = footerMode === 'custom' ? {
    brand: footerContrastSafe(validColor(config.footer_brand_color) ? config.footer_brand_color : palette.deep, palette.footer, palette.deep),
    text: footerContrastSafe(validColor(config.footer_text_color) ? config.footer_text_color : palette.ink, palette.footer, palette.ink),
    link: footerContrastSafe(validColor(config.footer_link_color) ? config.footer_link_color : palette.deep, palette.footer, palette.deep),
    copyright: footerContrastSafe(validColor(config.footer_copyright_color) ? config.footer_copyright_color : palette.deep, palette.footer, palette.deep)
  } : { brand: palette.deep, text: palette.ink, link: palette.deep, copyright: palette.deep };
  document.documentElement.style.setProperty('--home-footer-brand-color', footerColors.brand);
  document.documentElement.style.setProperty('--home-footer-text-color', footerColors.text);
  document.documentElement.style.setProperty('--home-footer-link-color', footerColors.link);
  document.documentElement.style.setProperty('--home-footer-copyright-color', footerColors.copyright);
  const backgroundMode = ["palette","uniform","custom"].includes(config.section_background_mode) ? config.section_background_mode : "palette";
  const heroBackground = /^#[0-9a-f]{6}$/i.test(config.section_background_hero || "") ? config.section_background_hero : palette.heroStart;
  const contentBackground = /^#[0-9a-f]{6}$/i.test(config.section_background_content || "") ? config.section_background_content : palette.paper;
  document.documentElement.dataset.homeBackgroundMode = backgroundMode;
  document.documentElement.style.setProperty("--home-section-hero-bg", backgroundMode === "custom" ? heroBackground : (backgroundMode === "uniform" ? palette.paper : "linear-gradient(135deg,"+palette.heroStart+","+palette.heroEnd+")"));
  document.documentElement.style.setProperty("--home-section-content-bg", backgroundMode === "custom" ? contentBackground : palette.paper);
  // Approved templates consume the same palette and background settings as the editor preview.
  const templateRoot = document.querySelector('.approved-homepage-template');
  if (templateRoot) {
    const heroSurface = backgroundMode === "custom" ? heroBackground : (backgroundMode === "uniform" ? palette.paper : "linear-gradient(135deg,"+palette.heroStart+","+palette.heroEnd+")");
    const contentSurface = backgroundMode === "custom" ? contentBackground : palette.paper;
    const luminance = color => { const channels = color.slice(1).match(/.{2}/g).map(part => parseInt(part,16)/255).map(value => value <= .04045 ? value/12.92 : Math.pow((value+.055)/1.055,2.4)); return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]; }; const contrast = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05); const headerInk = contrast('#ffffff',palette.header) >= contrast(palette.ink,palette.header) ? '#ffffff' : palette.ink; const templateVars = { paper:contentSurface, ink:palette.ink, headerInk, muted:palette.muted, accent:palette.accent, deep:palette.deep, soft:palette.soft, line:palette.line, header:palette.header, footer:palette.footer, hero:heroSurface, content:contentSurface, closing:palette.closing };
    Object.entries(templateVars).forEach(([key,value]) => templateRoot.style.setProperty('--template-'+key,value));
    templateRoot.style.backgroundColor = contentSurface;
    templateRoot.style.color = palette.ink;
    templateRoot.querySelectorAll('.nails-hero,.hero,.editorial,.promo,.legacy-hero,.template-restaurant-hero').forEach(section => { section.style.background = heroSurface; });
    templateRoot.querySelectorAll('.nails-gallery,.nails-services,.dish-grid,.collection-intro,.looks,.rooms,.room-title,.legacy-foot').forEach(section => { section.style.backgroundColor = contentSurface; });
  }
  const defaultTexts = {
    nav_collections_label: "Colecciones",
    nav_new_arrivals_label: "Novedades",
    nav_contact_label: "Contacto",
    nav_order_tracking_label: "Mis pedidos",
    footer_copyright_text: "Todos los derechos reservados.",
    hero_eyebrow: "BIENVENIDO",
    hero_title: "Descubre nuestras colecciones",
    hero_description: "Explora nuestras tiendas, productos y novedades.",
    hero_cta: "Explorar tiendas",
    hero_note: "Encuentra lo que buscas.",
    collections_eyebrow: "Nuestras tiendas",
    collections_title: "Explora nuestras colecciones",
    collections_aside: "Descubre cada tienda",
    new_eyebrow: "Novedades",
    new_title: "Lo más reciente",
    new_aside: "Productos disponibles",
    new_products_message: "Una selección de las últimas incorporaciones a nuestras colecciones.",
    closing_text: "Gracias por visitarnos",
    closing_brand: publicBusinessContext?.businessName || "Tienda",
    footer_description: "Descubre productos y novedades de nuestras tiendas."
  };
  if (presetTemplate && APPROVED_TEMPLATE_FOOTER_DEFAULTS[pageTemplate]) defaultTexts.footer_description = APPROVED_TEMPLATE_FOOTER_DEFAULTS[pageTemplate];
  const presetTexts = pageTemplate === "restaurant" ? {
    nav_collections_label: PUBLIC_TEMPLATE_COPY[pageTemplate].nav[0], nav_new_arrivals_label: PUBLIC_TEMPLATE_COPY[pageTemplate].nav[1], nav_contact_label: PUBLIC_TEMPLATE_COPY[pageTemplate].nav[2], nav_order_tracking_label: PUBLIC_TEMPLATE_COPY[pageTemplate].nav[3],
    hero_eyebrow: PUBLIC_TEMPLATE_COPY[pageTemplate].heroEyebrow, hero_title: PUBLIC_TEMPLATE_COPY[pageTemplate].heroTitle, hero_description: PUBLIC_TEMPLATE_COPY[pageTemplate].heroDescription, hero_cta: PUBLIC_TEMPLATE_COPY[pageTemplate].heroCta, hero_note: PUBLIC_TEMPLATE_COPY[pageTemplate].heroNote,
    collections_eyebrow: PUBLIC_TEMPLATE_COPY[pageTemplate].collectionsEyebrow, collections_title: PUBLIC_TEMPLATE_COPY[pageTemplate].collectionsTitle, collections_aside: PUBLIC_TEMPLATE_COPY[pageTemplate].collectionsAside,
    new_eyebrow: PUBLIC_TEMPLATE_COPY[pageTemplate].newEyebrow, new_title: PUBLIC_TEMPLATE_COPY[pageTemplate].newTitle, new_aside: PUBLIC_TEMPLATE_COPY[pageTemplate].newAside,
    closing_text: PUBLIC_TEMPLATE_COPY[pageTemplate].closing, closing_brand: publicBusinessContext?.businessName || "Tienda",
    footer_description: defaultTexts.footer_description
  } : null;
  const texts = presetTexts
    ? Object.fromEntries(Object.entries(presetTexts).map(([key,value]) => [key, value]))
    : Object.fromEntries(Object.entries(defaultTexts).map(([key,value]) => [key, config.texts?.[key] || value]));
  const templateTextBindings = {
    restaurant: { template_restaurant_nav_1:'nav_collections_label',template_restaurant_nav_2:'nav_new_arrivals_label',template_restaurant_nav_3:'nav_contact_label',template_restaurant_nav_4:'nav_order_tracking_label',template_restaurant_hero_eyebrow:'hero_eyebrow',template_restaurant_hero_title:'hero_title',template_restaurant_hero_description:'hero_description',template_restaurant_hero_cta:'hero_cta',template_restaurant_menu_eyebrow:'collections_eyebrow',template_restaurant_menu_title:'collections_title',template_restaurant_menu_aside:'collections_aside' },
    hardware: { template_hardware_nav_1:'nav_collections_label',template_hardware_nav_2:'nav_new_arrivals_label',template_hardware_nav_3:'nav_contact_label',template_hardware_nav_4:'nav_order_tracking_label',template_hardware_hero_eyebrow:'hero_eyebrow',template_hardware_hero_title:'hero_title',template_hardware_hero_description:'hero_description',template_hardware_hero_cta:'hero_cta',template_hardware_utility_1:'header_tagline',template_hardware_utility_2:'hero_note' },
    fashion: { template_fashion_nav_1:'nav_collections_label',template_fashion_nav_2:'nav_new_arrivals_label',template_fashion_nav_3:'nav_contact_label',template_fashion_nav_4:'nav_order_tracking_label',template_fashion_hero_eyebrow:'hero_eyebrow',template_fashion_hero_title:'hero_title',template_fashion_hero_description:'hero_description',template_fashion_hero_cta:'hero_cta',template_fashion_collection_eyebrow:'collections_eyebrow',template_fashion_collection_title:'collections_title' },
    home: { template_home_nav_1:'nav_collections_label',template_home_nav_2:'nav_new_arrivals_label',template_home_nav_3:'nav_contact_label',template_home_nav_4:'nav_order_tracking_label',template_home_hero_eyebrow:'hero_eyebrow',template_home_hero_title:'hero_title',template_home_hero_description:'hero_description',template_home_hero_cta:'hero_cta',template_home_room_eyebrow:'collections_eyebrow',template_home_room_title:'collections_title' }
  };
  if (presetTemplate) {
    const templateContent = config.template_content || {};
    for (const [field,target] of Object.entries(templateTextBindings[pageTemplate] || {})) {
      if (typeof templateContent[field] === 'string') texts[target] = templateContent[field];
    }
  }
  const sections = { ...(config.sections || {}) };
  const visibleIds = new Set(Array.isArray(config.visible_store_ids) ? config.visible_store_ids : []);
  configuredHomepageStoreIds = visibleIds;

  // Element-level visibility is configured per business in homepage_settings.sections.
  document.querySelectorAll("[data-home-element]").forEach(element => {
    const key = element.dataset.homeElement;
    element.hidden = sections[key] === false;
  });

  document.querySelectorAll("[data-home-section]").forEach(section => {
    const key = section.dataset.homeSection;
    section.hidden = sections[key] === false;
  });
  const main = document.querySelector("main");
  if (main && !presetTemplate) {
    const mainSections = [...main.querySelectorAll("[data-home-section]")].filter(section =>
      ["hero", "collections", "new_arrivals", "closing"].includes(section.dataset.homeSection)
    );
    const sectionMap = new Map(mainSections.map(section => [section.dataset.homeSection, section]));
    const order = Array.isArray(config.section_order) ? config.section_order : ["hero", "collections", "new_arrivals", "closing"];
    order.forEach(key => { if (sectionMap.has(key)) main.appendChild(sectionMap.get(key)); });
    mainSections.forEach(section => { if (!order.includes(section.dataset.homeSection)) main.appendChild(section); });
  }

  const setText = (selector, value) => {
    const node = document.querySelector(selector);
    if (node) node.textContent = value ?? "";
  };
  setText("#header-tagline", texts.header_tagline);
  setText("#navCollectionsLabel", texts.nav_collections_label);
  setText("#navNewArrivalsLabel", texts.nav_new_arrivals_label);
  setText("#navContactLabel", texts.nav_contact_label);
  setText("#navOrderTrackingLabel", texts.nav_order_tracking_label);
  const siteHeader = document.querySelector(".site-header");
  const brand = document.querySelector(".site-header .brand");
  const brandLogo = document.getElementById("brand-logo-image");
  const brandMark = document.querySelector(".site-header .brand-mark");
  const brandName = document.querySelector(".site-header .brand-name");
  const configuredBrand = String(config.shared_brand_name || config.brand_name || '').trim();
  const tenantBrand = String(publicBusinessContext?.businessName || 'Tienda').trim();
  const effectiveBrand = configuredBrand || tenantBrand;
  renderPublicBrandName(brandName, effectiveBrand, config);
  if (brandName) brandName.dataset.brandColorMode = config.brand_color_mode === "separated" ? "separated" : "uniform";
  const markColor = /^#[0-9a-f]{6}$/i.test(config.brand_symbol_color || "") ? config.brand_symbol_color : palette.accent;
  if (brandMark) { brandMark.textContent = config.brand_symbol ?? "✦"; brandMark.style.color = markColor; }
  const logoPath = config.logo_image_path || "";
  const businessLogoPath = publicBusinessContext?.logoUrl || "";
  const businessLogoUrl = /^https?:\/\//i.test(businessLogoPath) ? businessLogoPath : imageUrl(businessLogoPath);
  const logoUrl = (logoPath ? imageUrl(logoPath) : "") || businessLogoUrl || "";
  const logoPosition = ["left", "center", "right"].includes(config.logo_position) ? config.logo_position : "center";
  const logoSize = ["small", "medium", "large"].includes(config.logo_size) ? config.logo_size : "medium";
  if (siteHeader) { siteHeader.dataset.logoPosition = logoPosition; siteHeader.dataset.logoSize = logoSize; siteHeader.dataset.logoShowTagline = config.logo_show_tagline === false ? "false" : "true"; }
  if (brand) { brand.dataset.logoPosition = logoPosition; brand.dataset.logoSize = logoSize; }
  if (brandLogo) {
    if (logoUrl) { brandLogo.src = logoUrl; brandLogo.hidden = false; }
    else { brandLogo.removeAttribute("src"); brandLogo.hidden = true; }
  }
  const imageOnly = Boolean(logoUrl && config.logo_mode === "image_only");
  if (brandMark) brandMark.hidden = true;
  if (brandName) brandName.hidden = imageOnly;
  if (brand) brand.classList.toggle("has-custom-logo", Boolean(logoUrl));
  const tagline = document.getElementById("header-tagline");
  if (tagline) tagline.hidden = true;
  const eyebrow = document.querySelector("#hero-eyebrow");
  if (eyebrow) {
    const decorative = eyebrow.querySelector(":scope > span");
    eyebrow.textContent = texts.hero_eyebrow || "";
    if (decorative) eyebrow.prepend(decorative);
  }
  setText("#intro-title", texts.hero_title);
  setText("#hero-description", texts.hero_description);
  const cta = document.querySelector("#hero-cta");
  if (cta) {
    const arrow = cta.querySelector("span");
    cta.textContent = (texts.hero_cta || "") + " ";
    if (arrow) cta.append(arrow);
  }
  const note = document.querySelector("#hero-note");
  if (note) {
    const line = note.querySelector(".note-line");
    note.textContent = texts.hero_note || "";
    if (line) note.prepend(line);
  }
  setText("#collections-eyebrow", texts.collections_eyebrow);
  setText("#collections-title", texts.collections_title);
  setText("#collectionsAside", texts.collections_aside);
  setText("#new-eyebrow", texts.new_eyebrow);
  setText("#new-title", texts.new_title);
  setText("#new-aside", texts.new_aside);
  setText("#closing-text", texts.closing_text);
  setText("#closing-brand", texts.closing_brand);
  setText("#footer-description", texts.footer_description);
  const stampText = document.querySelector("[data-home-element='hero_stamp_text']");
  if (stampText) stampText.textContent = texts.hero_stamp_text || "";
  const stampSymbol = document.querySelector("[data-home-element='hero_stamp_symbol']");
  if (stampSymbol) stampSymbol.textContent = config.hero_stamp_symbol || "✦";
  const heroCaption = document.querySelector("[data-home-element='hero_caption']");
  if (heroCaption) heroCaption.textContent = texts.hero_caption || "";
  setText("#footerCopyrightText", texts.footer_copyright_text);
  const footerBrand = document.querySelector(".footer-brand");
  if (footerBrand) {
    footerBrand.textContent = effectiveBrand;
    footerBrand.href = publicBusinessUrl("./", {}, publicBusinessContext);
  }
  const socialConfig = config.social_links || {};
  document.querySelectorAll('.social-links [data-social]').forEach(anchor => {
    const item = socialConfig[anchor.dataset.social];
    const href = String(item?.url || '').trim();
    let safeUrl = false;
    try { const parsed = new URL(href); safeUrl = ['https:','http:'].includes(parsed.protocol) && !parsed.username && !parsed.password; } catch {}
    const enabled = item?.enabled === true && safeUrl;
    anchor.hidden = !enabled;
    anchor.style.display = enabled ? '' : 'none';
    if (enabled) {
      anchor.href = href;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    } else {
      anchor.removeAttribute('href');
    }
  });
  const copyrightName = document.getElementById('footerCopyrightName');
  if (copyrightName) copyrightName.textContent = effectiveBrand;

  const heroImage = document.querySelector(".intro-visual .visual-main img");
  if (heroImage) {
    const visual = heroImage.closest(".visual-main");
    if (visual) visual.classList.remove("image-load-failed");
    const configuredHeroPath = config.hero_image_path || "";
    const configuredHeroUrl = configuredHeroPath ? imageUrl(configuredHeroPath) : "";
    let heroFallbackAttempted = false;
    heroImage.onerror = () => {
      // La vista previa del editor reutiliza la identidad visual del negocio cuando
      // la imagen principal del hero no está disponible en el navegador público.
      // Mantener el mismo fallback evita publicar una portada con la columna visual vacía.
      if (!heroFallbackAttempted && logoUrl && heroImage.src !== logoUrl) {
        heroFallbackAttempted = true;
        heroImage.dataset.publicHeroFallback = "business-logo";
        heroImage.style.objectFit = "contain";
        heroImage.style.padding = "7%";
        heroImage.src = logoUrl;
        return;
      }
      heroImage.hidden = true;
      visual?.classList.add("image-load-failed");
    };
    heroImage.onload = () => {
      heroImage.hidden = false;
      visual?.classList.remove("image-load-failed");
    };
    const source = configuredHeroUrl || logoUrl;
    if (source) {
      heroImage.hidden = false;
      heroImage.src = source;
    } else {
      heroImage.removeAttribute("src");
      heroImage.hidden = true;
    }
    const shape = ["circle","rounded","square","oval","arch","diamond"].includes(config.hero_visual_shape) ? config.hero_visual_shape : "circle";
    const haloEnabled = config.hero_halo_enabled !== false;
    const pageBackgroundColor = backgroundMode === "custom" ? contentBackground : palette.paper;
    const haloColor = /^#[0-9a-f]{6}$/i.test(config.hero_halo_color || "") ? config.hero_halo_color : pageBackgroundColor;
    const visualBackgroundColor = /^#[0-9a-f]{6}$/i.test(config.hero_visual_background_color || "") ? config.hero_visual_background_color : pageBackgroundColor;
    const haloIntensity = Math.max(0, Math.min(100, Number.isFinite(Number(config.hero_halo_intensity)) ? Number(config.hero_halo_intensity) : 35));
    const zoom = Math.max(100, Math.min(300, Number.isFinite(Number(config.hero_image_zoom)) ? Number(config.hero_image_zoom) : 107));
    const positionX = Math.max(0, Math.min(100, Number.isFinite(Number(config.hero_image_position_x)) ? Number(config.hero_image_position_x) : 50));
    const positionY = Math.max(-50, Math.min(150, Number.isFinite(Number(config.hero_image_position_y)) ? Number(config.hero_image_position_y) : 50));
    if (visual) {
      const heroVisual = visual.closest(".intro-visual") || visual;
      heroVisual.dataset.heroShape = shape;
      heroVisual.dataset.heroHalo = haloEnabled ? "true" : "false";
      heroVisual.style.setProperty("--hero-halo-color", haloColor);
      heroVisual.style.setProperty("--hero-visual-background-color", visualBackgroundColor);
      heroVisual.style.setProperty("--hero-halo-opacity", String(haloIntensity / 100));
    }
    // Keep the public Hero image plane identical to the editor preview.
    heroImage.style.position = "absolute";
    heroImage.style.left = "calc(100% - " + positionX + "%)";
    heroImage.style.top = "calc(100% - " + positionY + "%)";
    heroImage.style.width = "140%";
    heroImage.style.height = "140%";
    heroImage.style.maxWidth = "none";
    heroImage.style.objectFit = "contain";
    heroImage.style.objectPosition = "center";
    heroImage.style.padding = "0";
    heroImage.style.setProperty("--hero-image-zoom", String(zoom / 100));
  }

  const cards = config.cards || {};
  const grid = document.querySelector(".collection-grid");
  const visibleStoreRows = storeRows.filter(store => store.is_active && store.catalog_enabled !== false && visibleIds.has(store.id));
  if (grid) {
    grid.innerHTML = visibleStoreRows.map((store, index) =>
      '<a class="collection-card collection-card-dynamic" data-store-id="' + escapeHtml(store.id) + '" href="' + escapeHtml(publicBusinessUrl("acceso/index.html", { tienda: store.slug }, publicBusinessContext)) + '">' +
      '<span class="card-number" data-card-number="' + String(index + 1).padStart(2, "0") + '"><i></i></span>' +
      '<span class="card-content"><span class="card-title"></span><span class="card-action"><span aria-hidden="true">↗</span></span></span></a>'
    ).join("");
  }
  document.querySelectorAll(".collection-card[data-store-id]").forEach(card => {
    const storeId = card.dataset.storeId;
    const store = storeRows.find(item => item.id === storeId);
    const slug = store?.slug || STORE_LINKS[storeId];
    const cardConfig = cards[slug] || {};
    card.hidden = !(store && store.is_active && store.catalog_enabled !== false && visibleIds.has(store.id));
    const title = card.querySelector(".card-title");
    const action = card.querySelector(".card-action");
    const number = card.querySelector(".card-number");
    if (title) title.textContent = cardConfig.title || store?.name || "";
    if (action) {
      const arrow = action.querySelector("span");
      action.textContent = (cardConfig.action || "Explorar colección") + " ";
      if (arrow) action.append(arrow);
    }
    if (number) number.textContent = (number.dataset.cardNumber ? number.dataset.cardNumber + " " : "") + (cardConfig.eyebrow || store?.name || "");
    let cardImage = card.querySelector(".collection-card-image");
    const imagePath = cardConfig.image_path || "";
    if (imagePath) {
      const url = imageUrl(imagePath);
      if (url) {
        if (!cardImage) {
          cardImage = document.createElement("img");
          cardImage.className = "collection-card-image";
          cardImage.alt = "";
          cardImage.setAttribute("aria-hidden", "true");
          cardImage.draggable = false;
          card.prepend(cardImage);
        }
        cardImage.src = url;
        const x = Math.max(0, Math.min(100, Number(cardConfig.image_position_x ?? 50)));
        const defaultY = 50;
        const y = Math.max(0, Math.min(100, Number(cardConfig.image_position_y ?? defaultY)));
        const zoom = Math.max(100, Math.min(200, Number(cardConfig.image_zoom ?? 100)));
        cardImage.style.objectPosition = "50% 50%";
        const translateX = (50 - x) * (zoom / 100 - 1);
        const translateY = (50 - y) * (zoom / 100 - 1);
        cardImage.style.transform = "translate(" + translateX.toFixed(2) + "%, " + translateY.toFixed(2) + "%) scale(" + (zoom / 100) + ")";
        card.style.removeProperty("background-image");
      }
    } else {
      cardImage?.remove();
      card.style.removeProperty("background-image");
    }
  });

  if (grid) {
    const visibleCards = [...grid.querySelectorAll(".collection-card")].filter(card => !card.hidden);
    const count = visibleCards.length;
    const requestedTemplate = config.template;
    const template = requestedTemplate === "four" && count === 4 ? "four" : requestedTemplate === "five" && count === 5 ? "five" : count <= 1 ? "one" : count === 2 ? "two" : count === 3 ? "three" : "grid";
    grid.dataset.template = template;
    if (template === "grid") {
      grid.style.gridTemplateColumns = "repeat(2,minmax(0,1fr))";
      visibleCards.forEach(card => { card.dataset.layoutPosition = "auto"; card.style.gridArea = "auto"; });
      const savedGridOrder = Object.entries(config.layout?.grid || {}).sort(([a],[b]) => a.localeCompare(b, "en", { numeric: true })).map(([,slug]) => slug);
      const gridRank = new Map(savedGridOrder.map((slug,index) => [slug,index]));
      visibleCards.sort((a,b) => {
        const slugA = storeRows.find(store => store.id === a.dataset.storeId)?.slug;
        const slugB = storeRows.find(store => store.id === b.dataset.storeId)?.slug;
        const rankA = gridRank.has(slugA) ? gridRank.get(slugA) : 100000 + (Number(storeRows.find(store => store.id === a.dataset.storeId)?.homepage_order)||0);
        const rankB = gridRank.has(slugB) ? gridRank.get(slugB) : 100000 + (Number(storeRows.find(store => store.id === b.dataset.storeId)?.homepage_order)||0);
        return rankA - rankB;
      }).forEach(card => grid.appendChild(card));
    } else {
      grid.style.gridTemplateColumns = "";
      const layoutDefaults = {
        one: { primary: visibleStoreRows[0]?.slug },
        two: { left: visibleStoreRows[0]?.slug, right: visibleStoreRows[1]?.slug },
        three: { left: visibleStoreRows[0]?.slug, right_top: visibleStoreRows[1]?.slug, right_bottom: visibleStoreRows[2]?.slug },
        four: { top_left: visibleStoreRows[0]?.slug, top_right: visibleStoreRows[1]?.slug, bottom_left: visibleStoreRows[2]?.slug, bottom_right: visibleStoreRows[3]?.slug },
        five: { left_tall: visibleStoreRows[0]?.slug, right_top: visibleStoreRows[1]?.slug, right_bottom: visibleStoreRows[2]?.slug, bottom_left: visibleStoreRows[3]?.slug, bottom_right: visibleStoreRows[4]?.slug }
      };
      const order = template === "one" ? ["primary"] : template === "two" ? ["left", "right"] : template === "three" ? ["left", "right_top", "right_bottom"] : template === "four" ? ["top_left", "top_right", "bottom_left", "bottom_right"] : ["left_tall", "right_top", "right_bottom", "bottom_left", "bottom_right"];
      const layout = { ...layoutDefaults[template], ...(config.layout?.[template] || {}) };

      // Compatibilidad con las claves antiguas guardadas por el editor de mosaicos.
      // En la plantilla de cinco tiendas, top_left/top_right corresponden a
      // left_tall/right_top; si no se normalizan, CSS Grid los coloca en celdas
      // automáticas y la tarjeta grande deja de ocupar las dos filas.
      const slotAliases = template === "five" ? {
        top_left: "left_tall",
        top_right: "right_top",
        center_right: "right_bottom",
        middle_right: "right_bottom",
        right_middle: "right_bottom",
        left: "left_tall",
        right: "right_top"
      } : {};
      const normalizedLayout = {};
      Object.entries(layout).forEach(([slot, slug]) => {
        const normalizedSlot = slotAliases[slot] || slot;
        if (order.includes(normalizedSlot) && slug) normalizedLayout[normalizedSlot] = slug;
      });
      const slotBySlug = new Map(Object.entries(normalizedLayout).map(([slot, slug]) => [slug, slot]));
      const slugById = new Map(storeRows.map(store => [store.id, store.slug]));
      const usedSlots = new Set();
      visibleCards.forEach((card, index) => {
        const slug = slugById.get(card.dataset.storeId);
        let slot = slotBySlug.get(slug);
        if (!order.includes(slot) || usedSlots.has(slot)) {
          slot = order.find(candidate => !usedSlots.has(candidate)) || order[index] || order[0];
        }
        usedSlots.add(slot);
        card.dataset.layoutPosition = slot;
        card.style.gridArea = slot;
      });
      visibleCards.sort((a,b) => order.indexOf(a.dataset.layoutPosition) - order.indexOf(b.dataset.layoutPosition)).forEach(card => grid.appendChild(card));
    }
  }

  const backgroundPath = config.background_image_path || "";
  let layer = document.getElementById("homepageBackgroundLayer");
  if (backgroundPath) {
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "homepageBackgroundLayer";
      layer.className = "homepage-background-layer";
      layer.setAttribute("aria-hidden", "true");
      document.body.prepend(layer);
    }
    const url = imageUrl(backgroundPath);
    layer.style.backgroundImage = 'linear-gradient(rgba(255,250,252,.62),rgba(255,250,252,.62)),url("' + url.replace(/"/g, "%22") + '")';
    document.body.classList.add("homepage-has-background");
  } else {
    layer?.remove();
    document.body.classList.remove("homepage-has-background");
  }
}

async function loadStoreVisibility() {
  const { data, error } = await supabase.from("stores")
    .select("id,name,slug,is_active,catalog_enabled,show_in_homepage,homepage_order,homepage_card_title,homepage_card_eyebrow,homepage_card_action,homepage_image_path")
    .eq("business_id", publicBusinessContext.businessId)
    .order("homepage_order").order("name");
  if (error) {
    console.warn("No se pudo consultar el estado de las tiendas:", error.message);
    return null;
  }
  storeRows = data || [];
  STORE_LINKS = Object.fromEntries(storeRows.map(store => [store.id, store.slug]));
  activeStoreIds = new Set(storeRows.filter(store => store.is_active && store.catalog_enabled !== false).map(store => store.id));
  applyHomepageSettings();
  return activeStoreIds;
}

async function renderNailsCategoryGallery() {
  if (document.body.dataset.pageTemplate !== "nails") return;
  const grid = document.querySelector("[data-nails-category-grid]");
  if (!grid) return;
  const stores = storeRows.filter(store => store.is_active && store.catalog_enabled !== false);
  const store = stores.length === 1 ? stores[0] : stores.find(item => item.show_in_homepage !== false);
  if (!store) {
    grid.innerHTML = '<p class="nails-category-empty">Configura una tienda activa para mostrar sus categorías.</p>';
    return;
  }
  const bookingLink = document.querySelector(".nails-booking");
  if (bookingLink) bookingLink.href = publicBusinessUrl("catalogo/index.html", { tienda: store.slug }, publicBusinessContext);
  const { data: categories, error } = await supabase.from("categories")
    .select("id,name,slug").eq("store_id", store.id).eq("is_active", true).order("name").limit(6);
  if (error) {
    console.warn("No se pudieron cargar las categorías de Nails Studio:", error.message);
    grid.innerHTML = '<p class="nails-category-empty">No fue posible cargar las categorías en este momento.</p>';
    return;
  }
  if (!categories?.length) {
    grid.innerHTML = '<p class="nails-category-empty">Todavía no hay categorías activas. Crea las categorías de tus diseños en Administración → Tiendas y categorías y aparecerán aquí automáticamente.</p>';
    return;
  }
  const categoryIds = categories.map(category => category.id);
  const { data: products, error: productsError } = await supabase.from("products")
    .select("id,category_id,name").eq("store_id", store.id).eq("is_active", true).eq("is_archived", false).in("category_id", categoryIds);
  if (productsError) console.warn("No se pudieron consultar productos para las imágenes de categorías:", productsError.message);
  const productIds = (products || []).map(product => product.id);
  let images = [];
  if (productIds.length) {
    const result = await supabase.from("product_images")
      .select("product_id,image_path,is_primary,is_catalog_cover,sort_order")
      .in("product_id", productIds).eq("is_active", true).order("sort_order");
    if (!result.error) images = result.data || [];
  }
  const categoryCards = categories.map(category => {
    const categoryProducts = (products || []).filter(product => product.category_id === category.id);
    const product = categoryProducts[0];
    const photo = product && (images.find(image => image.product_id === product.id && image.is_catalog_cover)
      || images.find(image => image.product_id === product.id && image.is_primary)
      || images.find(image => image.product_id === product.id));
    const image = photo?.image_path ? '<img src="' + escapeHtml(imageUrl(photo.image_path)) + '" alt="' + escapeHtml(category.name) + '" loading="lazy">' : '';
    const href = publicBusinessUrl("catalogo/index.html", { tienda: store.slug, categoria: category.slug }, publicBusinessContext);
    return '<a class="nail-work" href="' + escapeHtml(href) + '" aria-label="Ver categoría ' + escapeHtml(category.name) + '">' + image + '<span class="nails-category-overlay">' + escapeHtml(category.name) + '</span></a>';
  });
  grid.innerHTML = categoryCards.join("");
}


const money = (amount, currency = "NIO") => {
  try {
    return new Intl.NumberFormat("es-NI", { style: "currency", currency }).format(Number(amount || 0));
  } catch {
    return `C$ ${Number(amount || 0).toFixed(2)}`;
  }
};

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

const imageUrl = path => { const value = String(path || "").trim(); const prefix = "https://lljlmyshxijzuzyzafxa.supabase.co/storage/v1/object/public/product-images/"; if (value.startsWith(prefix)) return value; if (!value || /^https?:/i.test(value)) return ""; return supabase.storage.from("product-images").getPublicUrl(value).data?.publicUrl || ""; };

async function loadNewArrivals() {
  const container = document.getElementById("newProducts");
  const message = document.getElementById("newProductsMessage");
  if (!container || !message) return;

  try {
    // La carga de tiendas se inicia en el bootstrap; si se demora, no bloqueamos las novedades.
    const visibleHomepageIds = new Set(storeRows.filter(store => store.is_active && store.catalog_enabled !== false && configuredHomepageStoreIds.has(store.id)).map(store => store.id));
    if (!visibleHomepageIds.size) {
      message.textContent = "Muy pronto encontrarás aquí nuestros productos disponibles.";
      return;
    }
    const { data: products, error } = await supabase
      .from("products")
      .select("id, store_id, category_id, name, description, price, currency, created_at, is_archived")
      .in("store_id", [...visibleHomepageIds])
      .eq("is_active", true)
      .eq("is_archived", false)
      .order("created_at", { ascending: false })
      .limit(24);

    if (error) throw error;
    const visibleProducts = (products || []).filter(product => activeStoreIds === null || activeStoreIds.has(product.store_id));
    const productIds = visibleProducts.map(product => product.id);
    if (!productIds.length) {
      message.textContent = "Muy pronto encontrarás aquí nuestros productos disponibles.";
      return;
    }

    const [categoriesResult, imagesResult, variantsResult] = await Promise.allSettled([
      supabase.from("categories").select("id, name").eq("is_active", true),
      supabase.from("product_images").select("product_id, image_path, is_primary, sort_order, is_active").in("product_id", productIds).eq("is_active", true).order("sort_order"),
      supabase.from("product_variants").select("product_id, stock, is_active").in("product_id", productIds).eq("is_active", true)
    ]);
    const unwrap = (result, label) => {
      if (result.status === "rejected") { console.warn("No se pudieron cargar " + label + " para novedades:", result.reason); return []; }
      if (result.value.error) { console.warn("No se pudieron cargar " + label + " para novedades:", result.value.error.message); return []; }
      return result.value.data || [];
    };
    const categories = unwrap(categoriesResult, "categorías");
    const images = unwrap(imagesResult, "imágenes");
    const variants = unwrap(variantsResult, "variantes");
    const categoryMap = new Map(categories.map(category => [category.id, category.name]));
    const cards = visibleProducts.map(product => {
      const image = images.find(item => item.product_id === product.id && item.is_primary)
        || images.find(item => item.product_id === product.id);
      const available = variants.some(variant => variant.product_id === product.id && Number(variant.stock) > 0);
      const storeSlug = STORE_LINKS[product.store_id];
      if (!storeSlug) return "";
      const href = publicBusinessUrl("acceso/index.html", { tienda: storeSlug, producto: product.id }, publicBusinessContext);
      const picture = image?.image_path
        ? `<img src="${escapeHtml(imageUrl(image.image_path))}" alt="${escapeHtml(product.name)}" loading="lazy">`
        : `<div class="new-product-placeholder">${escapeHtml(publicBusinessContext?.businessName || "Tienda")}</div>`;

      if (document.body.dataset.pageTemplate === "restaurant") {
        const dishImage = image?.image_path
          ? `<img src="${escapeHtml(imageUrl(image.image_path))}" alt="${escapeHtml(product.name)}" loading="lazy">`
          : `<div class="restaurant-dish-placeholder">${escapeHtml(categoryMap.get(product.category_id) || "Especialidad")}</div>`;
        return `<article class="restaurant-dish"><a href="${href}"><div class="restaurant-dish-media">${dishImage}</div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.description || categoryMap.get(product.category_id) || "Preparado para disfrutar.")}</p><strong>${money(product.price, product.currency)}</strong></a></article>`;
      }
      return `<article class="new-product-card">
        <a class="new-product-link" href="${href}">
          <div class="new-product-image">${picture}<span class="new-product-tag">${available ? "NUEVO" : "AGOTADO"}</span></div>
          <div class="new-product-info">
            <p class="new-product-category">${escapeHtml(categoryMap.get(product.category_id) || "Colección")}</p>
            <h3 class="new-product-name">${escapeHtml(product.name)}</h3>
            <p class="new-product-price">${money(product.price, product.currency)}</p>
          </div>
        </a>
      </article>`;
    }).filter(Boolean);

    if (!cards.length) {
      message.textContent = "Muy pronto encontrarás aquí nuestros productos disponibles.";
      return;
    }

    container.innerHTML = cards.slice(0, document.body.dataset.pageTemplate === "restaurant" ? 3 : 4).join("");
    message.textContent = String(homepageSettings?.texts?.new_products_message || "Una selección de las últimas incorporaciones a nuestras colecciones.");
  } catch (error) {
    console.error("No se pudieron cargar las novedades:", error);
    message.textContent = "Estamos preparando nuevas sorpresas para ti.";
  }
}

const currentYear = document.getElementById("current-year");
if (currentYear) currentYear.textContent = String(new Date().getFullYear());

const withHomepageTimeout = (promise, label) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error("Tiempo de espera agotado al cargar " + label)), 10000))
]);
withHomepageTimeout(resolvePublicBusiness(supabase), "el negocio público").then(context => {
  publicBusinessContext = context;
  applyPublicBusinessIdentity(context);
  return Promise.allSettled([
    withHomepageTimeout(loadHomepageSettings(), "la configuración de portada"),
    withHomepageTimeout(loadStoreVisibility(), "las tiendas")
  ]);
}).then(async () => {
  applyHomepageSettings();
  // El encabezado ya está configurado; no debe esperar a que terminen las consultas de productos.
  document.body.classList.remove("homepage-config-loading");
  if (homepageSettings?.page_template) void syncPublicActivitiesLink(supabase, publicBusinessContext, document.querySelector("[data-omnira-activities-link]") || document.getElementById("navActivitiesLabel"));
  try {
    await withHomepageTimeout(renderNailsCategoryGallery(), "las categorías de Nails Studio");
    await withHomepageTimeout(loadNewArrivals(), "los productos de portada");
  } catch (error) {
    console.error("No se pudieron cargar todos los productos de portada:", error);
    const message = document.getElementById("newProductsMessage");
    if (message) message.textContent = "No pudimos cargar los productos en este momento.";
  } finally {
    document.body.classList.remove("homepage-config-loading");
  }
}).catch(error => {
  console.error("No se pudo iniciar la portada:", error);
  document.body.classList.remove("homepage-config-loading");
  const message = document.getElementById("newProductsMessage");
  if (message) message.textContent = "No pudimos identificar este negocio. Revisa el enlace público.";
});
