export interface OwnershipCostInput {
  annualDistanceKm: number;
  fuelConsumptionKmPerLiter: number;
  fuelPricePerLiter: number;
  monthlyInsurance: number;
  annualIpva: number;
  annualMaintenance: number;
  monthlyFinancing?: number;
  monthlyParking?: number;
  monthlyTolls?: number;
  annualLicensing?: number;
  annualDepreciation?: number;
}

export interface OwnershipCostBreakdown {
  monthlyFuel: number;
  monthlyInsurance: number;
  monthlyIpva: number;
  monthlyMaintenance: number;
  monthlyFinancing: number;
  monthlyParking: number;
  monthlyTolls: number;
  monthlyLicensing: number;
  monthlyDepreciation: number;
  totalMonthly: number;
  totalAnnual: number;
  monthlyEconomicCost: number;
  annualEconomicCost: number;
}

/**
 * Returns non-blocking plausibility warnings for user-provided cost inputs.
 * Very low annual mileage can be valid, so it is never rejected automatically.
 */
export function getOwnershipCostWarnings(input: OwnershipCostInput): string[] {
  if (input.annualDistanceKm >= 0 && input.annualDistanceKm < 1000) {
    return [
      "A quilometragem anual informada é inferior a 1.000 km. Confira se você digitou o total anual correto (por exemplo, 12.000 km, e não 12 km). Se o valor for intencional, o cálculo continuará usando exatamente o número informado.",
    ];
  }

  return [];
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

  const optionalAmounts: Array<keyof Pick<OwnershipCostInput, "monthlyFinancing" | "monthlyParking" | "monthlyTolls" | "annualLicensing" | "annualDepreciation">> = [
    "monthlyFinancing", "monthlyParking", "monthlyTolls", "annualLicensing", "annualDepreciation",
  ];

  for (const field of optionalAmounts) {
    const value = input[field];
    if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value < 0)) {
      throw new Error(`${field} deve ser um número finito igual ou maior que zero.`);
    }
  }

  const monthlyFuel =
    (input.annualDistanceKm / 12 / input.fuelConsumptionKmPerLiter) *
    input.fuelPricePerLiter;
  const monthlyInsurance = input.monthlyInsurance;
  const monthlyIpva = input.annualIpva / 12;
  const monthlyMaintenance = input.annualMaintenance / 12;
  const monthlyFinancing = input.monthlyFinancing ?? 0;
  const monthlyParking = input.monthlyParking ?? 0;
  const monthlyTolls = input.monthlyTolls ?? 0;
  const monthlyLicensing = (input.annualLicensing ?? 0) / 12;
  const monthlyDepreciation = (input.annualDepreciation ?? 0) / 12;

  const monthlyCashOutflow =
    monthlyFuel + monthlyInsurance + monthlyIpva + monthlyMaintenance +
    monthlyFinancing + monthlyParking + monthlyTolls + monthlyLicensing;
  const monthlyEconomicCost =
    monthlyFuel + monthlyInsurance + monthlyIpva + monthlyMaintenance +
    monthlyParking + monthlyTolls + monthlyLicensing + monthlyDepreciation;

  return {
    monthlyFuel: round(monthlyFuel),
    monthlyInsurance: round(monthlyInsurance),
    monthlyIpva: round(monthlyIpva),
    monthlyMaintenance: round(monthlyMaintenance),
    monthlyFinancing: round(monthlyFinancing),
    monthlyParking: round(monthlyParking),
    monthlyTolls: round(monthlyTolls),
    monthlyLicensing: round(monthlyLicensing),
    monthlyDepreciation: round(monthlyDepreciation),
    totalMonthly: round(monthlyCashOutflow),
    totalAnnual: round(monthlyCashOutflow * 12),
    monthlyEconomicCost: round(monthlyEconomicCost),
    annualEconomicCost: round(monthlyEconomicCost * 12),
  };
}

function round(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
