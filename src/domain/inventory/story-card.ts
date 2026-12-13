import type { StockVehicle } from './vehicle-stock';

export interface StoryCardContent {
  brand: string;
  brandInitials: string;
  title: string;
  details: string[];
  notes?: string;
  fipeLabel?: string;
  priceLabel: string;
  discountLabel?: string;
  contactLabel?: string;
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

export function brandInitials(brand: string): string {
  const words = brand.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'IC';
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

export function buildStoryCard(
  vehicle: StockVehicle,
  options: { brand?: string; contactPhone?: string } = {},
): StoryCardContent {
  const brand = options.brand?.trim() || 'InvestigaCar';
  const details = [
    vehicle.odometerKm !== undefined
      ? `${vehicle.odometerKm.toLocaleString('pt-BR')} km`
      : undefined,
    vehicle.fuel,
    vehicle.transmission,
  ].filter((item): item is string => Boolean(item?.trim()));

  let discountLabel: string | undefined;
  if (vehicle.fipePrice && vehicle.askingPrice < vehicle.fipePrice) {
    const discount =
      ((vehicle.fipePrice - vehicle.askingPrice) / vehicle.fipePrice) * 100;
    if (discount >= 1) discountLabel = `${discount.toFixed(0)}% ABAIXO DA FIPE`;
  }

  return {
    brand,
    brandInitials: brandInitials(brand),
    title: `${vehicle.make} ${vehicle.model} ${vehicle.modelYear}`,
    details,
    notes: vehicle.notes?.trim() || undefined,
    fipeLabel: vehicle.fipePrice ? `FIPE ${formatBRL(vehicle.fipePrice)}` : undefined,
    priceLabel: `POR ${formatBRL(vehicle.askingPrice)}`,
    discountLabel,
    contactLabel: options.contactPhone?.trim()
      ? `Propostas: ${options.contactPhone.trim()}`
      : undefined,
  };
}
