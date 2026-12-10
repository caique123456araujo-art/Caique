export interface OwnershipCostInput {
  annualDistanceKm: number;
  fuelConsumptionKmPerLiter: number;
  fuelPricePerLiter: number;
  monthlyInsurance: number;
  annualIpva: number;
  annualMaintenance: number;
  monthlyFinancing?: number;
}

export interface OwnershipCostBreakdown {
  monthlyFuel: number;
  monthlyInsurance: number;
  monthlyIpva: number;
  monthlyMaintenance: number;
  monthlyFinancing: number;
  totalMonthly: number;
  totalAnnual: number;
}

export function calculateOwnershipCost(
  input: OwnershipCostInput,
): OwnershipCostBreakdown {
  const nonNegativeFields: Array<keyof OwnershipCostInput> = [
    "annualDistanceKm",
    "fuelPricePerLiter",
    "monthlyInsurance",
    "annualIpva",
    "annualMaintenance",
    "monthlyFinancing",
  ];

  for (const field of nonNegativeFields) {
    const value = input[field];
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
      throw new Error(`${field} deve ser um número igual ou maior que zero.`);
    }
  }

  if (
    !Number.isFinite(input.fuelConsumptionKmPerLiter) ||
    input.fuelConsumptionKmPerLiter <= 0
  ) {
    throw new Error("O consumo deve ser maior que zero km/l.");
  }

  const monthlyFuel =
    (input.annualDistanceKm / 12 / input.fuelConsumptionKmPerLiter) *
    input.fuelPricePerLiter;
  const monthlyInsurance = input.monthlyInsurance;
  const monthlyIpva = input.annualIpva / 12;
  const monthlyMaintenance = input.annualMaintenance / 12;
  const monthlyFinancing = input.monthlyFinancing ?? 0;

  const totalMonthly =
    monthlyFuel +
    monthlyInsurance +
    monthlyIpva +
    monthlyMaintenance +
    monthlyFinancing;

  return {
    monthlyFuel: round(monthlyFuel),
    monthlyInsurance: round(monthlyInsurance),
    monthlyIpva: round(monthlyIpva),
    monthlyMaintenance: round(monthlyMaintenance),
    monthlyFinancing: round(monthlyFinancing),
    totalMonthly: round(totalMonthly),
    totalAnnual: round(totalMonthly * 12),
  };
}

function round(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
