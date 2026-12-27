import { modeFromEnv, PAYPAL_PROVIDER_ID } from "../modules/paypal-sandbox/config";
import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow, createInventoryLevelsWorkflow, createProductsWorkflow,
  createRegionsWorkflow, createSalesChannelsWorkflow, createShippingOptionsWorkflow,
  createShippingProfilesWorkflow, createStockLocationsWorkflow, createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow, linkSalesChannelsToStockLocationWorkflow, updateStoresWorkflow, updateRegionsWorkflow,
} from "@medusajs/medusa/core-flows";

// Fictional design brands. No real goods, payments, fulfillment, or external providers.
const catalog = [
  { brand: "orvel", handle: "orvel-arc-one", title: "Arc One", subtitle: "Sculptural wireless speaker", description: "Room-filling sound in an architectural silhouette. A precision-machined aluminum frame wraps tactile acoustic fabric.", price: 349, colors: ["Graphite", "Chalk"], weight: 2900 },
  { brand: "orvel", handle: "orvel-halo-headphones", title: "Halo Headphones", subtitle: "A quieter world", description: "An intimate listening experience with a refined metal headband and gently cushioned over-ear cups.", price: 199, colors: ["Onyx", "Sand"], weight: 275 },
  { brand: "orvel", handle: "orvel-form-dock", title: "Form Dock", subtitle: "Your daily ritual, elevated", description: "An anodized aluminum desktop dock for one simple, beautifully considered place to keep your essentials.", price: 89, colors: ["Silver", "Graphite"], weight: 480 },
  { brand: "veyrun", handle: "veyrun-traverse-28", title: "Traverse 28", subtitle: "28-litre all-terrain pack", description: "Balanced carry and streamlined access for long days beyond the marked trail. Technical ripstop and a clean, versatile form.", price: 169, colors: ["Moss", "Slate"], weight: 780 },
  { brand: "veyrun", handle: "veyrun-meridian-shell", title: "Meridian Shell", subtitle: "Lightweight weather protection", description: "A versatile protective shell engineered for movement under changing skies. Minimal detailing and articulation for layered comfort.", price: 259, colors: ["Alpine", "Ember"], weight: 360 },
  { brand: "liserelle", handle: "liserelle-personalized-pouch", title: "Trousse brodée personnalisée", subtitle: "Rose rayé · Référence Red", description: "Concept de trousse personnalisée, dimensions fournisseur 26,5 × 17 × 6,5 cm. Démonstration uniquement.", price: 32.90, colors: ["Red"], weight: 150 },
  { brand: "veyrun", handle: "veyrun-ridge-flask", title: "Ridge Flask", subtitle: "750 ml insulated flask", description: "A durable insulated flask with a compact profile, made for slow mornings, remote ridgelines and everyday repetition.", price: 45, colors: ["Slate", "Sand"], weight: 380 },
] as const;

export default async function seedDemoData({ container }: ExecArgs) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER);
  const link = container.resolve(ContainerRegistrationKeys.LINK);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const sc = container.resolve(Modules.SALES_CHANNEL);
  const storeService = container.resolve(Modules.STORE);
  const regionService = container.resolve(Modules.REGION);
  const taxService = container.resolve(Modules.TAX);
  const stockService = container.resolve(Modules.STOCK_LOCATION);
  const f = container.resolve(Modules.FULFILLMENT);
  const apiKeyService = container.resolve(Modules.API_KEY);
  const productService = container.resolve(Modules.PRODUCT);
  const inv = container.resolve(Modules.INVENTORY);

  const [store] = await storeService.listStores();
  const channelMap: Record<string, string> = {};
  for (const [brand, title] of [["orvel", "ORVÉL"], ["veyrun", "VEYRUN"], ["liserelle", "LISERELLE"]]) {
    let [channel] = await sc.listSalesChannels({ name: title });
    if (!channel) {
      const created = await createSalesChannelsWorkflow(container).run({ input: { salesChannelsData: [{ name: title }] } });
      channel = created.result[0];
    }
    channelMap[brand] = channel.id;
  }
  await updateStoresWorkflow(container).run({ input: {
    selector: { id: store.id }, update: { name: "Three Brand Lab", supported_currencies: [{ currency_code: "eur", is_default: true }], default_sales_channel_id: channelMap.orvel }
  }});

  const paymentProviders = ["pp_system_default", ...(modeFromEnv() === "off" ? [] : [PAYPAL_PROVIDER_ID])];
  let [region] = await regionService.listRegions({ name: "France" });
  if (!region) {
    const created = await createRegionsWorkflow(container).run({ input: { regions: [{ name: "France", currency_code: "eur", countries: ["fr"], payment_providers: paymentProviders }] } });
    region = created.result[0];
  } else {
    await updateRegionsWorkflow(container).run({ input: {selector:{id:region.id}, update:{payment_providers:paymentProviders}} });
  }
  if (!(await taxService.listTaxRegions({ country_code: "fr" })).length) {
    await createTaxRegionsWorkflow(container).run({ input: [{ country_code: "fr", provider_id: "tp_system" }] });
  }

  let [location] = await stockService.listStockLocations({ name: "France Test Warehouse" });
  if (!location) {
    const created = await createStockLocationsWorkflow(container).run({ input: { locations: [{ name: "France Test Warehouse", address: { city: "Nantes", country_code: "fr", address_1: "Test Warehouse (fictional)" } }] } });
    location = created.result[0];
    await link.create({ [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" } });
  }
  await updateStoresWorkflow(container).run({ input: { selector: { id: store.id }, update: { default_location_id: location.id } } });
  await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: location.id, add: Object.values(channelMap) } });

  let [profile] = await f.listShippingProfiles({ type: "default" });
  if (!profile) {
    const created = await createShippingProfilesWorkflow(container).run({ input: { data: [{ name: "Standard parcel", type: "default" }] } });
    profile = created.result[0];
  }
  const existingSets = await f.listFulfillmentSets({ name: "France Test delivery" }, { relations: ["service_zones"] });
  let fulfillmentSet = existingSets[0];
  if (!fulfillmentSet) {
    fulfillmentSet = await f.createFulfillmentSets({ name: "France Test delivery", type: "shipping", service_zones: [{ name: "France", geo_zones: [{ country_code: "fr", type: "country" }] }] });
    await link.create({ [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id } });
  }
  const shipping = [ { name: "Standard Shipping", code: "standard", amount: 8, label: "Standard", description: "Demo 2–3 days" }, { name: "Express Shipping", code: "express", amount: 16, label: "Express", description: "Demo next business day" } ];
  for (const option of shipping) {
    if (!(await f.listShippingOptions({ name: option.name })).length) {
      await createShippingOptionsWorkflow(container).run({ input: [{
        name: option.name, price_type: "flat", provider_id: "manual_manual", service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: profile.id, type: { label: option.label, description: option.description, code: option.code },
        prices: [{ currency_code: "eur", amount: option.amount }, { region_id: region.id, amount: option.amount }],
        rules: [{ attribute: "enabled_in_store", value: "true", operator: "eq" }, { attribute: "is_return", value: "false", operator: "eq" }],
      }] });
    }
  }

  const publicKeys: Record<string, string> = {};
  for (const brand of ["orvel", "veyrun", "liserelle"]) {
    let [key] = await apiKeyService.listApiKeys({ title: `${brand} demo storefront`, type: "publishable" });
    if (!key) {
      const created = await createApiKeysWorkflow(container).run({ input: { api_keys: [{ title: `${brand} demo storefront`, type: "publishable", created_by: "" }] } });
      key = created.result[0];
    }
    await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: key.id, add: [channelMap[brand]] } });
    publicKeys[brand] = key.token;
  }

  for (const product of catalog) {
    if ((await productService.listProducts({ handle: product.handle })).length) continue;
    const option = product.brand === "orvel" ? "Finish" : "Color";
    await createProductsWorkflow(container).run({ input: { products: [{
      title: product.title, subtitle: product.subtitle,
      handle: product.handle, description: product.description, status: ProductStatus.PUBLISHED,
      weight: product.weight, shipping_profile_id: profile.id,
      metadata: { brand: product.brand, assetKey: product.handle, fictional: true },
      options: [{ title: option, values: [...product.colors] }],
      variants: product.colors.map(color => ({ title: color, sku: `${product.handle.toUpperCase()}-${color.toUpperCase()}`,
        options: { [option]: color }, manage_inventory: true, allow_backorder: false,
        prices: [{ currency_code: "eur", amount: product.price }] })),
      sales_channels: [{ id: channelMap[product.brand] }],
    }] }});
  }
  const { data: inventoryItems } = await query.graph({ entity: "inventory_item", fields: ["id", "sku"] });
  const existing = await inv.listInventoryLevels({ location_id: location.id });
  const stocked = new Set(existing.map(level => level.inventory_item_id));
  const demoInventory = inventoryItems.filter(i => catalog.some(p => i.sku?.startsWith(p.handle.toUpperCase() + "-")) && !stocked.has(i.id));
  if (demoInventory.length) {
    await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: demoInventory.map(i => ({ location_id: location.id, inventory_item_id: i.id, stocked_quantity: 20 })) } });
  }

  // Publishable API keys are intended for public Store API requests, NOT admin access.
  log.info("Demo catalog seed complete; payment mode " + modeFromEnv() + "; no live commerce integrations enabled.");
  console.log("DEMO_CONFIG=" + JSON.stringify({MEDUSA_PUBLISHABLE_KEY_ORVEL: publicKeys.orvel, MEDUSA_PUBLISHABLE_KEY_VEYRUN: publicKeys.veyrun, MEDUSA_PUBLISHABLE_KEY_LISERELLE: publicKeys.liserelle, MEDUSA_REGION_ID: region.id, MEDUSA_SALES_CHANNEL_ID_ORVEL: channelMap.orvel, MEDUSA_SALES_CHANNEL_ID_VEYRUN: channelMap.veyrun, MEDUSA_SALES_CHANNEL_ID_LISERELLE: channelMap.liserelle}));
  console.log("DEMO_CONTRACT=" + JSON.stringify({ region_id: region.id, currency_code: "eur", country_code: "fr", sales_channels: channelMap, publishable_keys: publicKeys, shipping: shipping.map(o => ({name:o.name, price:o.amount})), products: catalog.map(p => ({handle:p.handle, price:p.price, variants:p.colors})) }));
}
