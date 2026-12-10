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
  const requiredAmounts: Array<keyof Omit<OwnershipCostInput, "monthlyFinancing" | "fuelConsumptionKmPerLiter">> = [
    "annualDistanceKm",
    "fuelPricePerLiter",
    "monthlyInsurance",
    "annualIpva",
    "annualMaintenance",
  ];

  for (const field of requiredAmounts) {
    const value = input[field];
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new Error(`${field} deve ser um número finito igual ou maior que zero.`);
    }
  }

  if (
    typeof input.fuelConsumptionKmPerLiter !== "number" ||
    !Number.isFinite(input.fuelConsumptionKmPerLiter) ||
    input.fuelConsumptionKmPerLiter <= 0
  ) {
    throw new Error("O consumo deve ser um número finito maior que zero km/l.");
  }

  if (
    input.monthlyFinancing !== undefined &&
    (!Number.isFinite(input.monthlyFinancing) || input.monthlyFinancing < 0)
  ) {
    throw new Error("A parcela do financiamento deve ser igual ou maior que zero.");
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
