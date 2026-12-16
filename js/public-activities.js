import { publicBusinessUrl } from "./public-business.js?v=20261214-industry-flow-tags-07";

export async function loadPublicActivities(client, businessContext) {
  if (!client?.rpc || !businessContext?.businessId) {
    throw new Error("No se pudo identificar el negocio.");
  }
  const { data, error } = await client.rpc("get_public_business_activities", {
    p_business_id: businessContext.businessId
  });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function syncPublicActivitiesLink(client, businessContext, link) {
  if (!link) return [];
  try {
    const activities = await loadPublicActivities(client, businessContext);
    link.href = publicBusinessUrl("actividades/index.html", {}, businessContext);
    link.hidden = activities.length === 0;
    return activities;
  } catch (error) {
    link.hidden = true;
    link.removeAttribute("href");
    console.warn("No se pudo comprobar si hay actividades públicas:", error?.message || error);
    return [];
  }
}
