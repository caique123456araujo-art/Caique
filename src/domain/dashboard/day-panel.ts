import {
  followUpState,
  isClosedLead,
  type Lead,
} from '../crm/leads';
import {
  daysInCurrentStatus,
  estimateMargin,
  stockWarnings,
  type PricingBandPercents,
  type StockVehicle,
} from '../inventory/vehicle-stock';

export interface AttentionItem {
  id: string;
  kind: 'lead' | 'vehicle';
  title: string;
  detail: string;
  priority: number;
}

export interface DayPanel {
  followUpsOverdue: number;
  followUpsToday: number;
  openLeads: number;
  vehiclesAvailable: number;
  vehiclesNegotiating: number;
  vehiclesReserved: number;
  vehiclesSold: number;
  staleNegotiations: number;
  totalAskingActive: number;
  estimatedMarginTotal: number;
  marginCoverage: number;
  belowFipeCount: number;
  averageDiscountPercent?: number;
  attention: AttentionItem[];
}

export function buildDayPanel(
  vehicles: StockVehicle[],
  leads: Lead[],
  percents: PricingBandPercents,
  now: Date = new Date(),
): DayPanel {
  const activeVehicles = vehicles.filter((vehicle) => vehicle.status !== 'sold');
  const discounts = activeVehicles
    .filter((vehicle) => vehicle.fipePrice)
    .map(
      (vehicle) =>
        ((vehicle.fipePrice! - vehicle.askingPrice) / vehicle.fipePrice!) * 100,
    );

  let estimatedMarginTotal = 0;
  let marginCoverage = 0;
  for (const vehicle of activeVehicles) {
    const margin = estimateMargin(vehicle, percents);
    if (margin) {
      estimatedMarginTotal += margin.amount;
      marginCoverage += 1;
    }
  }

  const attention: AttentionItem[] = [];
  for (const lead of leads) {
    const state = followUpState(lead, now);
    if (state === 'overdue' || state === 'today') {
      attention.push({
        id: `lead-${lead.id}`,
        kind: 'lead',
        title: lead.name,
        detail:
          state === 'overdue'
            ? `Follow-up vencido${lead.vehicleLabel ? ` • ${lead.vehicleLabel}` : ''}`
            : `Follow-up hoje${lead.vehicleLabel ? ` • ${lead.vehicleLabel}` : ''}`,
        priority: state === 'overdue' ? 0 : 1,
      });
    }
  }
  for (const vehicle of activeVehicles) {
    const days = daysInCurrentStatus(vehicle, now);
    if (vehicle.status === 'negotiation' && days >= 15) {
      attention.push({
        id: `vehicle-stale-${vehicle.id}`,
        kind: 'vehicle',
        title: `${vehicle.make} ${vehicle.model} ${vehicle.modelYear}`,
        detail: `Em negociação há ${days} dias. Follow-up ou revisar preço.`,
        priority: 2,
      });
    } else {
      const warnings = stockWarnings(vehicle, now).filter(
        (warning) => !warning.includes('follow-up'),
      );
      if (warnings.length > 0) {
        attention.push({
          id: `vehicle-warning-${vehicle.id}`,
          kind: 'vehicle',
          title: `${vehicle.make} ${vehicle.model} ${vehicle.modelYear}`,
          detail: warnings[0],
          priority: 3,
        });
      }
    }
  }
  attention.sort((a, b) => a.priority - b.priority || a.title.localeCompare(b.title));

  return {
    followUpsOverdue: leads.filter((lead) => followUpState(lead, now) === 'overdue').length,
    followUpsToday: leads.filter((lead) => followUpState(lead, now) === 'today').length,
    openLeads: leads.filter((lead) => !isClosedLead(lead)).length,
    vehiclesAvailable: vehicles.filter((vehicle) => vehicle.status === 'available').length,
    vehiclesNegotiating: vehicles.filter((vehicle) => vehicle.status === 'negotiation').length,
    vehiclesReserved: vehicles.filter((vehicle) => vehicle.status === 'reserved').length,
    vehiclesSold: vehicles.filter((vehicle) => vehicle.status === 'sold').length,
    staleNegotiations: vehicles.filter(
      (vehicle) =>
        vehicle.status === 'negotiation' && daysInCurrentStatus(vehicle, now) >= 15,
    ).length,
    totalAskingActive: activeVehicles.reduce(
      (sum, vehicle) => sum + vehicle.askingPrice,
      0,
    ),
    estimatedMarginTotal,
    marginCoverage,
    belowFipeCount: discounts.filter((discount) => discount > 0).length,
    averageDiscountPercent: discounts.length
      ? discounts.reduce((sum, discount) => sum + discount, 0) / discounts.length
      : undefined,
    attention: attention.slice(0, 5),
  };
}
