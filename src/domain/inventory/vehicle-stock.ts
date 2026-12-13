export type StockStatus = 'available' | 'negotiation' | 'reserved' | 'sold';

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  available: 'Disponível',
  negotiation: 'Negociação',
  reserved: 'Reservado',
  sold: 'Vendido',
};

export interface StockVehicle {
  id: string;
  make: string;
  model: string;
  modelYear: number;
  askingPrice: number;
  fipePrice?: number;
  acquisitionPrice?: number;
  odometerKm?: number;
  fuel?: string;
  transmission?: string;
  notes?: string;
  photoUris?: string[];
  preparationCost?: number;
  commissionCost?: number;
  otherCosts?: number;
  salePrice?: number;
  saleDate?: string;
  buyerName?: string;
  status: StockStatus;
  createdAt: string;
  statusChangedAt: string;
  updatedAt: string;
}

export interface PricingBandPercents {
  repasse: number;
  lojista: number;
  portal: number;
}

export const DEFAULT_PRICING_BAND_PERCENTS: PricingBandPercents = {
  repasse: 80,
  lojista: 84,
  portal: 100,
};

export interface PricingBands {
  repasse: number;
  lojista: number;
  portal: number;
}

export interface StockBackup {
  app: 'InvestigaCar';
  version: 1;
  exportedAt: string;
  vehicles: StockVehicle[];
  pricingBandPercents: PricingBandPercents;
  contactPhone?: string;
}

function assertPositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} deve ser maior que zero.`);
  }
}

export function calculatePricingBands(
  fipePrice: number,
  percents: PricingBandPercents,
): PricingBands {
  assertPositive(fipePrice, 'Valor FIPE');
  for (const [label, percent] of Object.entries(percents)) {
    if (!Number.isFinite(percent) || percent <= 0 || percent > 200) {
      throw new Error(`Percentual de ${label} deve ficar entre 1% e 200%.`);
    }
  }
  const band = (percent: number) => Math.round((fipePrice * percent) / 100);
  return {
    repasse: band(percents.repasse),
    lojista: band(percents.lojista),
    portal: band(percents.portal),
  };
}

export function totalVehicleCosts(
  vehicle: Pick<StockVehicle, 'preparationCost' | 'commissionCost' | 'otherCosts'>,
): number {
  return (vehicle.preparationCost ?? 0) + (vehicle.commissionCost ?? 0) + (vehicle.otherCosts ?? 0);
}

export function realizedProfit(
  vehicle: Pick<
    StockVehicle,
    'salePrice' | 'acquisitionPrice' | 'preparationCost' | 'commissionCost' | 'otherCosts'
  >,
): { amount: number; percent: number } | undefined {
  if (vehicle.salePrice === undefined || vehicle.acquisitionPrice === undefined) return undefined;
  const cost = vehicle.acquisitionPrice + totalVehicleCosts(vehicle);
  if (cost <= 0) return undefined;
  const amount = vehicle.salePrice - cost;
  return { amount, percent: (amount / cost) * 100 };
}

export function estimateMargin(
  vehicle: Pick<
    StockVehicle,
    'askingPrice' | 'acquisitionPrice' | 'fipePrice' | 'preparationCost' | 'commissionCost' | 'otherCosts'
  >,
  percents: PricingBandPercents,
): { amount: number; percent: number; basis: 'acquisition' | 'repasse-band' } | undefined {
  assertPositive(vehicle.askingPrice, 'Preço anunciado');
  let cost: number | undefined;
  let basis: 'acquisition' | 'repasse-band';
  if (vehicle.acquisitionPrice !== undefined) {
    assertPositive(vehicle.acquisitionPrice, 'Custo de aquisição');
    cost = vehicle.acquisitionPrice + totalVehicleCosts(vehicle);
    basis = 'acquisition';
  } else if (vehicle.fipePrice !== undefined) {
    cost = calculatePricingBands(vehicle.fipePrice, percents).repasse;
    basis = 'repasse-band';
  } else {
    return undefined;
  }
  const amount = vehicle.askingPrice - cost;
  return { amount, percent: (amount / cost) * 100, basis };
}

export function daysInCurrentStatus(
  vehicle: Pick<StockVehicle, 'statusChangedAt'>,
  now: Date = new Date(),
): number {
  const changedAt = new Date(vehicle.statusChangedAt).getTime();
  if (!Number.isFinite(changedAt)) return 0;
  return Math.max(0, Math.floor((now.getTime() - changedAt) / 86_400_000));
}

export function stockWarnings(
  vehicle: StockVehicle,
  now: Date = new Date(),
): string[] {
  const warnings: string[] = [];
  const currentYear = now.getFullYear();
  if (vehicle.modelYear > currentYear + 1) {
    warnings.push('Ano-modelo no futuro. Confira o cadastro.');
  }
  if (vehicle.fipePrice && vehicle.askingPrice < vehicle.fipePrice * 0.8) {
    warnings.push('Preço mais de 20% abaixo da FIPE informada. Confira ano, versão e FIPE.');
  }
  if (vehicle.fipePrice && vehicle.askingPrice > vehicle.fipePrice * 1.15) {
    warnings.push('Preço mais de 15% acima da FIPE informada.');
  }
  const age = currentYear - vehicle.modelYear;
  if (age >= 5 && vehicle.odometerKm !== undefined && vehicle.odometerKm / age < 1000) {
    warnings.push('Quilometragem muito baixa para a idade. Confira histórico e odômetro.');
  }
  if (vehicle.status === 'negotiation' && daysInCurrentStatus(vehicle, now) >= 15) {
    warnings.push('Em negociação há 15 dias ou mais. Hora de follow-up ou revisar preço.');
  }
  return warnings;
}

export function filterStock(
  vehicles: StockVehicle[],
  query: string,
  status: StockStatus | 'all',
): StockVehicle[] {
  const normalized = query
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  return vehicles.filter((vehicle) => {
    if (status !== 'all' && vehicle.status !== status) return false;
    if (!normalized) return true;
    const haystack = `${vehicle.make} ${vehicle.model} ${vehicle.modelYear} ${vehicle.fuel ?? ''} ${vehicle.transmission ?? ''}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return normalized.split(/\s+/).every((term) => haystack.includes(term));
  });
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

export function buildShareMessage(vehicle: StockVehicle, contactPhone?: string): string {
  const lines = [
    `🚗 ${vehicle.make} ${vehicle.model} ${vehicle.modelYear}`,
  ];
  const details = [
    vehicle.odometerKm !== undefined
      ? `${vehicle.odometerKm.toLocaleString('pt-BR')} km`
      : undefined,
    vehicle.fuel,
    vehicle.transmission,
  ].filter(Boolean);
  if (details.length) lines.push(details.join(' • '));
  if (vehicle.notes?.trim()) lines.push(vehicle.notes.trim());
  lines.push('');
  if (vehicle.fipePrice) {
    const below = ((vehicle.fipePrice - vehicle.askingPrice) / vehicle.fipePrice) * 100;
    lines.push(`📈 FIPE: ${formatBRL(vehicle.fipePrice)}`);
    lines.push(
      `📉 POR: ${formatBRL(vehicle.askingPrice)}${below > 0 ? ` (${below.toFixed(0)}% abaixo da FIPE)` : ''}`,
    );
  } else {
    lines.push(`💰 POR: ${formatBRL(vehicle.askingPrice)}`);
  }
  if (contactPhone?.trim()) {
    lines.push('', `📲 Propostas: ${contactPhone.trim()}`);
  }
  return lines.join('\n');
}

export function serializeStockBackup(backup: Omit<StockBackup, 'app' | 'version'>): string {
  return JSON.stringify({ app: 'InvestigaCar', version: 1, ...backup }, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStockVehicle(value: unknown): value is StockVehicle {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.make === 'string' &&
    typeof value.model === 'string' &&
    typeof value.modelYear === 'number' &&
    typeof value.askingPrice === 'number' &&
    ['available', 'negotiation', 'reserved', 'sold'].includes(String(value.status)) &&
    typeof value.createdAt === 'string' &&
    typeof value.statusChangedAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function parseStockBackup(text: string): StockBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Backup inválido: não é um JSON válido.');
  }
  if (!isRecord(parsed) || parsed.app !== 'InvestigaCar' || parsed.version !== 1) {
    throw new Error('Backup inválido: arquivo não reconhecido.');
  }
  if (!Array.isArray(parsed.vehicles) || !parsed.vehicles.every(isStockVehicle)) {
    throw new Error('Backup inválido: lista de veículos incompleta.');
  }
  const percents = parsed.pricingBandPercents;
  if (
    !isRecord(percents) ||
    typeof percents.repasse !== 'number' ||
    typeof percents.lojista !== 'number' ||
    typeof percents.portal !== 'number'
  ) {
    throw new Error('Backup inválido: percentuais de precificação ausentes.');
  }
  return {
    app: 'InvestigaCar',
    version: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    vehicles: parsed.vehicles,
    pricingBandPercents: {
      repasse: percents.repasse,
      lojista: percents.lojista,
      portal: percents.portal,
    },
    contactPhone: typeof parsed.contactPhone === 'string' ? parsed.contactPhone : undefined,
  };
}
