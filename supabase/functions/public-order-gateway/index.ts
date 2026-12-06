import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const validPhone = (v: string) => {
  let n = digits(v);
  if (n.length === 8) n = "505" + n;
  return n.length >= 10 && n.length <= 15 ? n : "";
};
const uuid = (v: unknown) => typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Método no permitido." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return reply({ error: "Servicio no disponible." }, 503);

  const suppliedKey = req.headers.get("apikey") || "";
  if (!suppliedKey || suppliedKey !== anon) return reply({ error: "Solicitud no autorizada." }, 401);

  try {
    const raw = await req.text();
    if (raw.length > 64_000) return reply({ error: "Solicitud demasiado grande." }, 413);
    const body = JSON.parse(raw);
    const action = String(body?.action || "");
    const businessId = body?.business_id;
    const phone = validPhone(body?.phone);
    if (!uuid(businessId) || !phone) return reply({ error: "Datos de consulta inválidos." }, 400);
    if (!["create_order", "track_phone", "track_details"].includes(action))
      return reply({ error: "Acción no permitida." }, 400);

    const admin = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    // The edge gateway receives the client address from the Supabase ingress.
    // Never accept an IP supplied in the JSON body.
    const forwarded = req.headers.get("x-forwarded-for") || "";
    const ip = (req.headers.get("cf-connecting-ip") || forwarded.split(",")[0] || "unknown").trim().slice(0, 100);

    const { data: limit, error: limitError } = await admin.rpc("omnira_consume_public_order_rate_limit", {
      p_action: action, p_ip: ip, p_phone: phone, p_business_id: businessId,
    });
    if (limitError) {
      console.error("public-order-gateway rate limit error", limitError);
      return reply({ error: "No fue posible validar la solicitud. Inténtalo nuevamente." }, 503);
    }
    if (!limit?.allowed) {
      return reply({ error: "Has realizado demasiadas solicitudes. Espera un momento e inténtalo nuevamente.",
        retry_after: Number(limit.retry_after) || 60 }, 429);
    }

    if (action === "create_order") {
      const args = body.args || {};
      if (!uuid(args.p_client_request_id) ||
          String(args.p_customer_name || "").trim().length < 2 ||
          validPhone(args.p_customer_phone) !== phone ||
          !["pickup", "delivery", "to_agree"].includes(args.p_delivery_method) ||
          !["transfer", "cash"].includes(args.p_payment_method) ||
          !Array.isArray(args.p_items) || args.p_items.length < 1 || args.p_items.length > 50)
        return reply({ error: "Revisa los datos del pedido." }, 400);
      const { data, error } = await admin.rpc("create_global_public_order", args);
      if (error) {
        console.warn("public-order-gateway create_order rejected", error.message);
        return reply({ error: error.message || "No fue posible registrar el pedido." }, 400);
      }
      return reply(data);
    }

    const args = body.args || {};
    if (action === "track_phone") {
      const { data, error } = await admin.rpc("get_global_order_statuses_by_phone", {
        p_phone: phone, p_business_id: businessId,
      });
      if (error) return reply({ error: "No fue posible consultar los pedidos." }, 400);
      return reply(data || []);
    }

    const number = digits(args.order_number);
    const isGlobal = args.is_global === true;
    if (!number || number.length > 18) return reply({ error: "Número de pedido inválido." }, 400);
    const rpc = isGlobal ? "get_public_global_order_details_by_number" : "get_public_order_details_by_number";
    const params = isGlobal
      ? { p_global_order_number: Number(number), p_phone: phone, p_business_id: businessId }
      : { p_order_number: Number(number), p_phone: phone, p_business_id: businessId };
    let { data, error } = await admin.rpc(rpc, params);
    if (error) return reply({ error: "No fue posible consultar el detalle del pedido." }, 400);
    if (!data && !isGlobal) {
      const fallback = await admin.rpc("get_public_global_order_details_by_number", {
        p_global_order_number: Number(number), p_phone: phone, p_business_id: businessId,
      });
      if (fallback.error) return reply({ error: "No fue posible consultar el detalle del pedido." }, 400);
      data = fallback.data;
    }
    return reply(data);
  } catch (error) {
    console.error("public-order-gateway unexpected error", error);
    return reply({ error: "No fue posible procesar la solicitud." }, 400);
  }
});