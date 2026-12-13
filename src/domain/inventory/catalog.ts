import type { StockStatus, StockVehicle } from './vehicle-stock';

export interface CatalogOptions {
  brand?: string;
  contactPhone?: string;
  title?: string;
}

export interface CatalogStats {
  totalVehicles: number;
  totalAskingPrice: number;
  vehiclesWithFipe: number;
  belowFipeCount: number;
  averageDiscountPercent?: number;
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

export function catalogEligibleVehicles(
  vehicles: StockVehicle[],
  statuses: StockStatus[] = ['available', 'negotiation'],
): StockVehicle[] {
  return vehicles.filter((vehicle) => statuses.includes(vehicle.status));
}

export function catalogStats(vehicles: StockVehicle[]): CatalogStats {
  const withFipe = vehicles.filter((vehicle) => vehicle.fipePrice);
  const discounts = withFipe.map(
    (vehicle) =>
      ((vehicle.fipePrice! - vehicle.askingPrice) / vehicle.fipePrice!) * 100,
  );
  return {
    totalVehicles: vehicles.length,
    totalAskingPrice: vehicles.reduce((sum, vehicle) => sum + vehicle.askingPrice, 0),
    vehiclesWithFipe: withFipe.length,
    belowFipeCount: discounts.filter((discount) => discount > 0).length,
    averageDiscountPercent: discounts.length
      ? discounts.reduce((sum, discount) => sum + discount, 0) / discounts.length
      : undefined,
  };
}

export function buildCatalogMessage(
  vehicles: StockVehicle[],
  options: CatalogOptions = {},
): string {
  if (vehicles.length === 0) {
    throw new Error('Selecione pelo menos um veículo para o catálogo.');
  }
  const brand = options.brand?.trim();
  const title = options.title?.trim() || 'Oportunidades disponíveis';
  const lines: string[] = [
    `🚗 *${title.toUpperCase()}*${brand ? ` — ${brand}` : ''}`,
    '',
  ];

  vehicles.forEach((vehicle, index) => {
    lines.push(`*${index + 1}. ${vehicle.make} ${vehicle.model} ${vehicle.modelYear}*`);
    const details = [
      vehicle.odometerKm !== undefined
        ? `${vehicle.odometerKm.toLocaleString('pt-BR')} km`
        : undefined,
      vehicle.fuel,
      vehicle.transmission,
    ].filter(Boolean);
    if (details.length) lines.push(details.join(' • '));
    if (vehicle.notes?.trim()) lines.push(vehicle.notes.trim());
    if (vehicle.fipePrice) {
      const discount =
        ((vehicle.fipePrice - vehicle.askingPrice) / vehicle.fipePrice) * 100;
      lines.push(
        `FIPE: ${formatBRL(vehicle.fipePrice)} | *POR: ${formatBRL(vehicle.askingPrice)}*${
          discount >= 1 ? ` (${discount.toFixed(0)}% abaixo)` : ''
        }`,
      );
    } else {
      lines.push(`*POR: ${formatBRL(vehicle.askingPrice)}*`);
    }
    lines.push('');
  });

  if (options.contactPhone?.trim()) {
    lines.push(`📲 Propostas: ${options.contactPhone.trim()}`);
  }
  return lines.join('\n').trim();
}
