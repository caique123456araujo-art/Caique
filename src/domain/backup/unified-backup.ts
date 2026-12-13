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
    typeof percents.portal !== 'number'
  ) {
    throw new Error('Backup único inválido: faixas de preço ausentes.');
  }
  const vehicles = parsed.stock.vehicles as StockVehicle[];
  const leads = parsed.leads as Lead[];
  if (
    !vehicles.every(
      (vehicle) =>
        isRecord(vehicle) &&
        typeof vehicle.id === 'string' &&
        typeof vehicle.make === 'string' &&
        typeof vehicle.model === 'string',
    ) ||
    !leads.every(
      (lead) =>
        isRecord(lead) && typeof lead.id === 'string' && typeof lead.name === 'string',
    )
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
    leads,
    story: {
      brand: typeof parsed.story.brand === 'string' ? parsed.story.brand : 'InvestigaCar',
      contactPhone:
        typeof parsed.story.contactPhone === 'string' ? parsed.story.contactPhone : '',
      logoUri: typeof parsed.story.logoUri === 'string' ? parsed.story.logoUri : undefined,
      template: typeof parsed.story.template === 'string' ? parsed.story.template : 'dark',
    },
  };
}
