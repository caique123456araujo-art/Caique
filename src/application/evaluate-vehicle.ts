import type { Evidence, MoneyRange, VehicleDossier, VehicleIdentity } from "../domain/vehicle/types";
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
  dossier: VehicleDossier;
  warnings: string[];
  dataStatus: "user_input_only";
}

function evidence<T>(
  status: Evidence<T>["status"],
  value: T | null,
  notes: string[],
  source: string | null = null,
): Evidence<T> {
  return {
    status,
    value,
    source,
    consultedAt: null,
    notes,
  };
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

  const createdAt = input.createdAt ?? new Date().toISOString();
  const vehicle = { ...input.vehicle };
  const referenceEvidence = hasReferencePrice
    ? evidence(
        "user_provided",
        {
          currency: "BRL" as const,
          minimum: input.referencePrice!,
          reference: input.referencePrice!,
          maximum: input.referencePrice!,
        },
        ["Valor digitado pelo usuário; não foi obtido de uma consulta FIPE."],
        "Informado pelo usuário",
      )
    : evidence<MoneyRange>(
        "not_consulted",
        null,
        ["Nenhum valor de referência foi informado ou consultado."],
      );

  const dossier: VehicleDossier = {
    id: input.id,
    vehicle,
    createdAt,
    updatedAt: createdAt,
    askingPrice: hasAskingPrice
      ? evidence<number>(
          "user_provided",
          input.askingPrice!,
          ["Preço anunciado digitado pelo usuário; não foi verificado em anúncio externo."],
          "Informado pelo usuário",
        )
      : evidence<number>(
          "not_consulted",
          null,
          ["Nenhum preço anunciado foi informado ou consultado."],
        ),
    referencePrice: referenceEvidence,
    marketPrice: evidence<MoneyRange>(
      "not_consulted",
      null,
      ["Nenhuma amostra de anúncios ou pesquisa de mercado foi consultada."],
    ),
    auctionHistory: evidence<boolean>(
      "not_consulted",
      null,
      ["Histórico de leilão não consultado; ausência de dados não significa ausência de leilão."],
    ),
    accidentHistory: evidence<boolean>(
      "not_consulted",
      null,
      ["Histórico de sinistro não consultado; ausência de dados não significa ausência de sinistro."],
    ),
    restrictions: evidence<string[]>(
      "not_consulted",
      null,
      ["Restrições administrativas ou judiciais não consultadas."],
    ),
    debts: evidence<number>(
      "not_consulted",
      null,
      ["Débitos e tributos não consultados."],
    ),
  };

  const warnings = [
    "Esta avaliação usa somente os dados informados pelo usuário.",
    "Nenhuma consulta FIPE, histórico, restrição, leilão ou sinistro foi realizada.",
    "Os campos marcados como não consultados não podem ser interpretados como resultado negativo ou veículo sem ocorrências.",
  ];

  if (!priceAnalysis) {
    warnings.push("Comparação de preço indisponível: informe os dois valores.");
  }
  if (!ownershipCosts) {
    warnings.push("Custo de propriedade ainda não calculado.");
  }

  return {
    id: input.id,
    vehicle,
    createdAt,
    askingPrice: input.askingPrice ?? null,
    priceAnalysis,
    ownershipCosts,
    dossier,
    warnings,
    dataStatus: "user_input_only",
  };
}
