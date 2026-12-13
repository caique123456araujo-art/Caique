import type { Lead } from '../crm/leads';
import type {
  PricingBandPercents,
  StockVehicle,
} from '../inventory/vehicle-stock';

export interface StorySettingsBackup {
  brand: string;
  contactPhone: string;
  logoUri?: string;
  template: string;
}

export interface UnifiedBackup {
  app: 'InvestigaCar';
  kind: 'unified';
  version: 1;
  exportedAt: string;
  stock: {
    vehicles: StockVehicle[];
    pricingBandPercents: PricingBandPercents;
    contactPhone: string;
  };
  leads: Lead[];
  story: StorySettingsBackup;
}

export function serializeUnifiedBackup(
  backup: Omit<UnifiedBackup, 'app' | 'kind' | 'version'>,
): string {
  return JSON.stringify(
    { app: 'InvestigaCar', kind: 'unified', version: 1, ...backup },
    null,
    2,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function parseUnifiedBackup(text: string): UnifiedBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Backup inválido: não é um JSON válido.');
  }
  if (
    !isRecord(parsed) ||
    parsed.app !== 'InvestigaCar' ||
    parsed.kind !== 'unified' ||
    parsed.version !== 1 ||
    !isRecord(parsed.stock) ||
    !Array.isArray(parsed.stock.vehicles) ||
    !Array.isArray(parsed.leads) ||
    !isRecord(parsed.story)
  ) {
    throw new Error('Backup único inválido ou incompleto.');
  }
  const percents = parsed.stock.pricingBandPercents;
  if (
    !isRecord(percents) ||
    typeof percents.repasse !== 'number' ||
    typeof percents.lojista !== 'number' ||
    typeof percents.portal !== 'number' ||
    [percents.repasse, percents.lojista, percents.portal].some(
      (value) => !Number.isFinite(value) || value < 1 || value > 200,
    )
  ) {
    throw new Error('Backup único inválido: faixas de preço ausentes.');
  }
  const vehicles = parsed.stock.vehicles as StockVehicle[];
  const leads = parsed.leads as Lead[];
  const vehicleStatuses = new Set(['available', 'negotiation', 'reserved', 'sold']);
  const leadStages = new Set(['new', 'contacted', 'negotiating', 'proposal', 'won', 'lost']);
  const numericVehicleFields = [
    'fipePrice', 'acquisitionPrice', 'odometerKm', 'preparationCost',
    'commissionCost', 'otherCosts', 'salePrice',
  ];
  if (
    !vehicles.every(
      (vehicle) =>
        isRecord(vehicle) &&
        typeof vehicle.id === 'string' && vehicle.id.length > 0 &&
        typeof vehicle.make === 'string' && vehicle.make.length > 0 &&
        typeof vehicle.model === 'string' && vehicle.model.length > 0 &&
        typeof vehicle.modelYear === 'number' && Number.isFinite(vehicle.modelYear) &&
        typeof vehicle.askingPrice === 'number' && vehicle.askingPrice > 0 &&
        typeof vehicle.status === 'string' && vehicleStatuses.has(vehicle.status) &&
        numericVehicleFields.every(
          (field) => vehicle[field] === undefined ||
            (typeof vehicle[field] === 'number' && Number.isFinite(vehicle[field]) && vehicle[field] >= 0),
        ) &&
        (vehicle.photoUris === undefined ||
          (Array.isArray(vehicle.photoUris) && vehicle.photoUris.every((uri) => typeof uri === 'string'))),
    ) ||
    !leads.every(
      (lead) =>
        isRecord(lead) &&
        typeof lead.id === 'string' && lead.id.length > 0 &&
        typeof lead.name === 'string' && lead.name.length > 0 &&
        typeof lead.stage === 'string' && leadStages.has(lead.stage),
    ) ||
    new Set(vehicles.map((vehicle) => vehicle.id)).size !== vehicles.length ||
    new Set(leads.map((lead) => lead.id)).size !== leads.length
  ) {
    throw new Error('Backup único inválido: veículos ou leads incompletos.');
  }
  return {
    app: 'InvestigaCar',
    kind: 'unified',
    version: 1,
    exportedAt:
      typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    stock: {
      vehicles,
      pricingBandPercents: {
        repasse: percents.repasse,
        lojista: percents.lojista,
        portal: percents.portal,
      },
      contactPhone:
        typeof parsed.stock.contactPhone === 'string' ? parsed.stock.contactPhone : '',
    },
    leads: leads.map((lead) => ({ ...lead, notificationId: undefined })),
    story: {
      brand: typeof parsed.story.brand === 'string' ? parsed.story.brand : 'InvestigaCar',
      contactPhone:
        typeof parsed.story.contactPhone === 'string' ? parsed.story.contactPhone : '',
      logoUri: typeof parsed.story.logoUri === 'string' ? parsed.story.logoUri : undefined,
      template: ['dark', 'light', 'blue'].includes(String(parsed.story.template)) ? String(parsed.story.template) : 'dark',
    },
  };
}
