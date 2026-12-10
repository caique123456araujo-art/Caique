import type { VehicleSearchInput } from "./types";

export function normalizeSearchQuery(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");
}

export function normalizePlate(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, "").toLocaleUpperCase("pt-BR");
}

export function isSyntacticallyValidBrazilianPlate(value: string): boolean {
  const plate = normalizePlate(value);
  const oldFormat = /^[A-Z]{3}[0-9]{4}$/;
  const mercosulFormat = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;
  return oldFormat.test(plate) || mercosulFormat.test(plate);
}

export function normalizeVehicleSearchInput(
  input: VehicleSearchInput,
): VehicleSearchInput {
  return {
    ...input,
    query: normalizeSearchQuery(input.query),
    make: input.make?.trim() || undefined,
    model: input.model?.trim() || undefined,
  };
}
