import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { resolvePublicBusiness, publicBusinessUrl, applyPublicBusinessIdentity } from "./public-business.js?v=20261214-industry-flow-tags-07";
import { loadPublicActivities } from "./public-activities.js?v=20261216-public-activities-01";

const supabase = createClient(
  "https://lljlmyshxijzuzyzafxa.supabase.co",
  "sb_publishable_Tn9HC6_IA7wrlEmiFS7Beg_KHQd0alK"
);
const $ = id => document.getElementById(id);
const typeLabels = {
  seasonal: "Campaña de temporada",
  challenge: "Reto de participación",
  rewards: "Programa de recompensas"
};

function formatDate(value, timeZone) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("es-NI", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: timeZone || "America/Managua"
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("es-NI", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(date);
  }
}

function safeImageUrl(value) {
  try {
    const url = new URL(String(value || ""), window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function makeActivityCard(activity) {
  const article = document.createElement("article");
  article.className = "activity-card";
  const imageUrl = safeImageUrl(activity.cover_image_url);
  if (imageUrl) {
    const figure = document.createElement("figure");
    figure.className = "activity-card-cover";
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    figure.append(image);
    article.append(figure);
  }

  const content = document.createElement("div");
  content.className = "activity-card-content";
  const type = document.createElement("p");
  type.className = "activity-card-type";
  type.textContent = typeLabels[activity.activity_type] || "Actividad";
  const title = document.createElement("h2");
  title.textContent = activity.public_headline || activity.title || "Actividad";
  content.append(type, title);

  if (activity.public_subtitle) {
    const subtitle = document.createElement("p");
    subtitle.className = "activity-card-subtitle";
    subtitle.textContent = activity.public_subtitle;
    content.append(subtitle);
  }
  if (activity.description) {
    const description = document.createElement("p");
    description.className = "activity-card-description";
    description.textContent = activity.description;
    content.append(description);
  }

  const dates = document.createElement("p");
  dates.className = "activity-card-dates";
  const start = formatDate(activity.starts_at, activity.timezone);
  const end = formatDate(activity.ends_at, activity.timezone);
  dates.textContent = start && end ? start + " — " + end : start ? "Desde " + start : end ? "Hasta " + end : "Actividad vigente";
  content.append(dates);
  article.append(content);
  return article;
}

async function init() {
  const status = $("activitiesStatus");
  try {
    const business = await resolvePublicBusiness(supabase);
    applyPublicBusinessIdentity(business);
    const back = $("activityBackHome");
    if (back) back.href = publicBusinessUrl("./", {}, business);
    document.title = "Actividades | " + business.businessName;
    const activities = await loadPublicActivities(supabase, business);
    const list = $("publicActivitiesList");
    if (!activities.length) {
      status.textContent = "No hay actividades publicadas en este momento.";
      return;
    }
    status.hidden = true;
    list.replaceChildren(...activities.map(makeActivityCard));
  } catch (error) {
    console.error("No se pudieron cargar las actividades públicas:", error);
    status.textContent = "No se pudieron cargar las actividades. Intenta de nuevo más tarde.";
  }
}

void init();
