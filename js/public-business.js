import { resolveBusinessCapabilities } from './business-capabilities.js?v=20261214-industry-flow-tags-03';
/**
 * Resolves the public tenant from ?negocio=<slug> or a custom domain
 * registered in businesses.settings.public_domain.
 * Existing unqualified URLs continue to resolve to Concept By Lily.
 */
/**
 * @omnira-industry: dynamic-business-industry
 * @omnira-flow: public-tenant-resolution
 * @omnira-capability: industry_resolution,public_experience_routing
 */
export async function resolvePublicBusiness(client) {
  if (!client?.rpc) throw new Error("No se configuró el cliente de datos público.");
  const params = new URLSearchParams(window.location.search);
  const requestedSlug = params.get("negocio")?.trim() || null;
  const host = window.location.hostname || "";
  const { data, error } = await client.rpc("resolve_public_business", {
    p_slug: requestedSlug,
    p_host: host
  });
  if (error) throw new Error("No se pudo identificar el negocio de este enlace: " + error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (row?.business_id) {
    const { data: appSettings, error: appSettingsError } = await client
      .from("business_app_settings").select("online_store_enabled")
      .eq("business_id", row.business_id).maybeSingle();
    if (appSettingsError) throw new Error("No se pudo verificar la publicación de este negocio: " + appSettingsError.message);
    if (appSettings && appSettings.online_store_enabled === false) {
      throw new Error("La tienda en línea de este negocio está temporalmente desactivada.");
    }
  }
  if (!row?.business_id || !row?.business_slug) {
    throw new Error("El enlace corresponde a un negocio inexistente, inactivo o no publicado.");
  }
  // La identidad pública debe obtener el logo del propio negocio, no inventar
  // una marca textual cuando existe un archivo cargado en su perfil.
  const { data: identity, error: identityError } = await client
    .from("businesses").select("logo_url,industry,declared_industries:settings->declared_industries").eq("id", row.business_id).maybeSingle();
  if (identityError) console.warn("No se pudo cargar el logo del negocio:", identityError.message);
  const domain = String(row.public_domain || "").trim().toLowerCase();
  const validDomain = /^[a-z0-9.-]+$/.test(domain);
  // import.meta.url keeps the project-site base path on GitHub Pages as well as root deployments.
  const appBaseUrl = new URL("../", import.meta.url).href;
  let publicBaseUrl = validDomain ? "https://" + domain + "/" : appBaseUrl;
  const configuredBase = String(row.public_base_url || "").trim();
  if (!validDomain && configuredBase) {
    try {
      const parsedBase = new URL(configuredBase);
      if (parsedBase.protocol === "https:" && !parsedBase.username && !parsedBase.password) {
        if (!parsedBase.pathname.endsWith("/")) parsedBase.pathname += "/";
        parsedBase.search = "";
        parsedBase.hash = "";
        publicBaseUrl = parsedBase.href;
      }
    } catch {
      console.warn("La URL base pública configurada no es válida; se usará la ruta actual del sitio.");
    }
  }
  const industry = identity?.industry || 'general';
  const declaredIndustries = Array.isArray(identity?.declared_industries) ? identity.declared_industries : [];
  const businessCapabilities = resolveBusinessCapabilities({ industry, declared_industries: declaredIndustries });
  return {
    businessId: row.business_id,
    businessName: row.business_name || row.business_slug,
    businessSlug: row.business_slug,
    logoUrl: identity?.logo_url || "",
    industry,
    declaredIndustries,
    capabilities: businessCapabilities.capabilities,
    isAppointmentOnly: businessCapabilities.isAppointmentOnly,
    publicDomain: validDomain ? domain : null,
    publicBaseUrl
  };
}

export function publicBusinessUrl(path, params = {}, businessContext) {
  const context = businessContext;
  if (!context?.businessSlug) throw new Error("Falta el contexto del negocio para generar el enlace público.");
  const base = context.publicBaseUrl || window.location.origin;
  const url = new URL(path, base.endsWith("/") ? base : base + "/");
  url.searchParams.set("negocio", context.businessSlug);
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== null && value !== undefined && String(value) !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export function applyPublicBusinessIdentity(context) {
  if (!context?.businessName) return;
  document.title = context.businessName + " | Tienda";
  const brand = document.querySelector(".brand-name");
  if (brand) {
    brand.textContent = context.businessName;
    const brandLink = brand.closest("a");
    if (brandLink) brandLink.href = publicBusinessUrl("./", {}, context);
  }
  const footerBrand = document.querySelector(".footer-brand");
  if (footerBrand) {
    footerBrand.textContent = context.businessName;
    if (footerBrand.matches("a")) footerBrand.href = publicBusinessUrl("./", {}, context);
  }
  document.querySelectorAll('a[href="catalogo/index.html#orderTracking"]').forEach(link => {
    link.href = publicBusinessUrl("catalogo/index.html", {}, context) + "#orderTracking";
  });
  document.querySelectorAll('a[href="../"]').forEach(link => {
    link.href = publicBusinessUrl("./", {}, context);
  });
  const logo = document.querySelector(".brand-logo-image");
  if (logo) logo.alt = "Logo de " + context.businessName;
  const brandPattern = /concept\s+by\s+lily/gi;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let textNode;
  while ((textNode = walker.nextNode())) {
    if (textNode.parentElement?.closest("script,style")) continue;
    brandPattern.lastIndex = 0;
    if (brandPattern.test(textNode.nodeValue)) {
      brandPattern.lastIndex = 0;
      textNode.nodeValue = textNode.nodeValue.replace(brandPattern, context.businessName);
    }
  }
  document.querySelectorAll("*").forEach(element => {
    for (const attribute of element.getAttributeNames()) {
      const value = element.getAttribute(attribute);
      brandPattern.lastIndex = 0;
      if (value && brandPattern.test(value)) {
        brandPattern.lastIndex = 0;
        element.setAttribute(attribute, value.replace(brandPattern, context.businessName));
      }
    }
  });
  document.title = context.businessName + " | Tienda";
}
