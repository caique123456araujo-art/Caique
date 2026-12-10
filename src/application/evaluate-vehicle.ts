import type { VehicleIdentity } from "../domain/vehicle/types";
import {
  analyzeAskingPrice,
  type PriceAnalysis,
} from "../domain/valuation/price-analysis";
import {
  calculateOwnershipCost,
  type OwnershipCostBreakdown,
  type OwnershipCostInput,
} from "../domain/ownership/cost-calculator";

export interface EvaluateVehicleInput {
  id: string;
  vehicle: VehicleIdentity;
  askingPrice?: number;
  referencePrice?: number;
  ownershipCosts?: OwnershipCostInput;
  createdAt?: string;
}

export interface VehicleEvaluation {
  id: string;
  vehicle: VehicleIdentity;
  createdAt: string;
  askingPrice: number | null;
  priceAnalysis: PriceAnalysis | null;
  ownershipCosts: OwnershipCostBreakdown | null;
  warnings: string[];
  dataStatus: "user_input_only";
}

export function evaluateVehicle(
  input: EvaluateVehicleInput,
): VehicleEvaluation {
  if (!input.id.trim()) {
    throw new Error("A avaliação precisa de um identificador.");
  }
  if (!input.vehicle.make.trim() || !input.vehicle.model.trim()) {
    throw new Error("Informe a marca e o modelo do veículo.");
  }
  if (
    !Number.isInteger(input.vehicle.modelYear) ||
    input.vehicle.modelYear < 1886 ||
    input.vehicle.modelYear > 2200
  ) {
    throw new Error("Informe um ano-modelo válido.");
  }

  const hasAskingPrice = input.askingPrice !== undefined;
  const hasReferencePrice = input.referencePrice !== undefined;
  if (hasAskingPrice !== hasReferencePrice) {
    throw new Error(
      "Para comparar preços, informe o preço anunciado e o preço de referência.",
    );
  }

  const priceAnalysis =
    hasAskingPrice && hasReferencePrice
      ? analyzeAskingPrice(input.askingPrice!, input.referencePrice!)
      : null;

  const ownershipCosts = input.ownershipCosts
    ? calculateOwnershipCost(input.ownershipCosts)
    : null;

  const warnings = [
    "Esta avaliação usa somente os dados informados pelo usuário.",
    "Nenhuma consulta FIPE, histórico, restrição, leilão ou sinistro foi realizada.",
  ];

  if (!priceAnalysis) {
    warnings.push("Comparação de preço indisponível: informe os dois valores.");
  }
  if (!ownershipCosts) {
    warnings.push("Custo de propriedade ainda não calculado.");
  }

  return {
    id: input.id,
    vehicle: { ...input.vehicle },
    createdAt: input.createdAt ?? new Date().toISOString(),
    askingPrice: input.askingPrice ?? null,
    priceAnalysis,
    ownershipCosts,
    warnings,
    dataStatus: "user_input_only",
  };
}
