import { publicBusinessUrl } from "./public-business.js?v=20261219-public-activity-experience-04";

/**
 * Public activity queries shared by the homepage, catalog and activity directory.
 * Keep the experience renderer in actividad-experiencia-publica.js so importing
 * these helpers never starts page rendering or requires activity-page DOM nodes.
 */
export async function loadPublicActivities(client, business) {
  if (!client?.rpc || !business?.businessId) {
    throw new Error("Falta el contexto del negocio para consultar sus actividades.");
  }
  const { data, error } = await client.rpc("get_public_business_activities", {
    p_business_id: business.businessId
  });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function syncPublicActivitiesLink(client, business, link) {
  if (!link || !business?.businessId) return;
  try {
    const activities = await loadPublicActivities(client, business);
    const available = activities.length > 0;
    link.hidden = !available;
    if (available) {
      link.href = publicBusinessUrl("actividades/index.html", {}, business);
      link.setAttribute("aria-label", "Ver actividades de " + business.businessName);
    }
  } catch (error) {
    console.warn("No se pudo comprobar si hay actividades públicas:", error?.message || error);
    link.hidden = true;
  }
}
