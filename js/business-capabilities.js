/**
 * Omnira business capability registry.
 * @omnira-registry business-capabilities
 * Internal tags used by modules: @omnira-industry, @omnira-flow, @omnira-capability.
 * Add these tags to every new business-specific function.
 */
export const INDUSTRY_CAPABILITIES = Object.freeze({
  beauty: ['catalog', 'showcase', 'appointments'],
  nails: ['catalog', 'showcase', 'appointments'],
  nail_salon: ['catalog', 'showcase', 'appointments'],
  nail_studio: ['catalog', 'showcase', 'appointments'],
  esthetics: ['catalog', 'showcase', 'appointments'],
  esthetician: ['catalog', 'showcase', 'appointments'],
  cosmetology: ['catalog', 'showcase', 'appointments'],
  spa: ['catalog', 'showcase', 'appointments'],
  salon: ['catalog', 'showcase', 'appointments'],
  barber: ['catalog', 'showcase', 'appointments'],
  wellness: ['catalog', 'showcase', 'appointments'],
  healthcare: ['catalog', 'showcase', 'appointments'],
  services: ['catalog', 'showcase', 'appointments'],
  retail: ['catalog', 'orders', 'cart', 'order_tracking', 'inventory'],
  fashion: ['catalog', 'orders', 'cart', 'order_tracking', 'inventory'],
  hardware: ['catalog', 'orders', 'cart', 'order_tracking', 'inventory'],
  home: ['catalog', 'orders', 'cart', 'order_tracking', 'inventory'],
  wholesale: ['catalog', 'orders', 'cart', 'order_tracking', 'inventory'],
  restaurant: ['menu'],
  food: ['menu'],
  general: ['catalog', 'orders', 'cart', 'order_tracking', 'inventory']
});

const normalizeIndustry = value => String(value || '').trim().toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_-]/g, '_');

/**
 * @omnira-industry: dynamic-business-industry
 * @omnira-flow: business-routing
 * @omnira-capability: industry_resolution
 */
export function resolveBusinessCapabilities(business = {}) {
  const industries = [...new Set([
    business.industry,
    ...(Array.isArray(business.declared_industries) ? business.declared_industries : [])
  ].map(normalizeIndustry).filter(Boolean))];
  const capabilities = new Set();
  let recognizedIndustry = false;
  for (const industry of industries) {
    const industryCapabilities = INDUSTRY_CAPABILITIES[industry];
    if (!industryCapabilities) continue;
    recognizedIndustry = true;
    for (const capability of industryCapabilities) capabilities.add(capability);
  }
  if (!recognizedIndustry) {
    for (const capability of INDUSTRY_CAPABILITIES.general) capabilities.add(capability);
  }
  return {
    industries,
    capabilities: [...capabilities],
    has: capability => capabilities.has(capability),
    isAppointmentOnly: capabilities.has('appointments') && !capabilities.has('orders')
  };
}
