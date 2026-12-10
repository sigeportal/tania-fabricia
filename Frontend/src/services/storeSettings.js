const STORAGE_KEY = 'tania_fabricia_store_settings';

export const DEFAULT_STORE_SETTINGS = {
  storeName: 'Tânia Fabrícia',
  storeTagline: 'Costura Criativa',
  whatsapp: '',
  instagram: '',
  pickupAddress: 'Ateliê Tânia Fabrícia — Endereço informado após a confirmação',
  localDeliveryFee: 10.0,
  localDeliveryEnabled: true,
  shippingFixedFee: 0, // 0 = A combinar via WhatsApp
  shippingFeeMode: 'a_combinar', // 'a_combinar' | 'fixo'
  productionDaysNote: 'Peças sob encomenda: 5 a 10 dias úteis de produção artesanal',
};

export function getStoreSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STORE_SETTINGS };
    return { ...DEFAULT_STORE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_STORE_SETTINGS };
  }
}

export function saveStoreSettings(settings) {
  const merged = { ...DEFAULT_STORE_SETTINGS, ...settings };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  return merged;
}

export function slugifyCategory(text = '') {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}
