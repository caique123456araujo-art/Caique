import type { VehicleIdentity } from "../vehicle/types";
import {
  calculateOwnershipCost,
  getOwnershipCostWarnings,
  type OwnershipCostBreakdown,
  type OwnershipCostInput,
} from "../ownership/cost-calculator";

export interface VehicleComparisonCandidate {
  id: string;
  vehicle: VehicleIdentity;
  askingPrice?: number;
  referencePrice?: number;
  ownershipCosts?: OwnershipCostInput;
}

export type ComparisonDirection = "first" | "second" | "tie" | "unavailable";

export interface ComparisonMetric {
  direction: ComparisonDirection;
  firstValue: number | null;
  secondValue: number | null;
  difference: number | null;
  differencePercent: number | null;
  explanation: string;
}

export interface VehicleComparison {
  first: { id: string; vehicle: VehicleIdentity; ownershipCosts: OwnershipCostBreakdown | null };
  second: { id: string; vehicle: VehicleIdentity; ownershipCosts: OwnershipCostBreakdown | null };
  askingPrice: ComparisonMetric;
  referenceGap: ComparisonMetric;
  monthlyEconomicCost: ComparisonMetric;
  overallVerdict: "insufficient_data";
  limitations: string[];
}

function validPositive(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function lowerIsBetterMetric(
  first: number | null,
  second: number | null,
  label: string,
): ComparisonMetric {
  if (first === null || second === null) {
    return {
      direction: "unavailable",
      firstValue: first,
      secondValue: second,
      difference: null,
      differencePercent: null,
      explanation: `Comparação de ${label} indisponível: informe os dois valores.`,
    };
  }

  const difference = round(first - second);
  const differencePercent = second === 0 ? null : round((difference / second) * 100, 2);
  const direction: ComparisonDirection =
    Math.abs(difference) < 0.005 ? "tie" : difference < 0 ? "first" : "second";

  return {
    direction,
    firstValue: first,
    secondValue: second,
    difference,
    differencePercent,
    explanation:
      direction === "tie"
        ? `Os valores de ${label} são iguais na precisão apresentada.`
        : `O ${(direction === "first" ? "primeiro" : "segundo")} veículo tem menor ${label} informado.`,
  };
}

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function validateCandidate(candidate: VehicleComparisonCandidate, label: string): void {
  if (!candidate.id.trim()) throw new Error(`Identificador do ${label} é obrigatório.`);
  if (!candidate.vehicle.make.trim() || !candidate.vehicle.model.trim()) {
    throw new Error(`Marca e modelo do ${label} são obrigatórios.`);
  }
  if (!Number.isInteger(candidate.vehicle.modelYear) || candidate.vehicle.modelYear < 1886 || candidate.vehicle.modelYear > 2200) {
    throw new Error(`Ano-modelo do ${label} inválido.`);
  }
  if (candidate.askingPrice !== undefined && !validPositive(candidate.askingPrice)) {
    throw new Error(`Preço anunciado do ${label} deve ser positivo e finito.`);
  }
  if (candidate.referencePrice !== undefined && !validPositive(candidate.referencePrice)) {
    throw new Error(`Referência de preço do ${label} deve ser positiva e finita.`);
  }
  if ((candidate.askingPrice === undefined) !== (candidate.referencePrice === undefined)) {
    throw new Error(`Informe preço anunciado e referência juntos para o ${label}, ou deixe ambos vazios.`);
  }
}

export function compareVehicles(
  first: VehicleComparisonCandidate,
  second: VehicleComparisonCandidate,
): VehicleComparison {
  validateCandidate(first, "primeiro veículo");
  validateCandidate(second, "segundo veículo");
  if (first.id === second.id) throw new Error("A comparação precisa de dois veículos diferentes.");

  const firstCosts = first.ownershipCosts ? calculateCosts(first.ownershipCosts) : null;
  const secondCosts = second.ownershipCosts ? calculateCosts(second.ownershipCosts) : null;

  const askingPrice = lowerIsBetterMetric(
    first.askingPrice ?? null,
    second.askingPrice ?? null,
    "preço anunciado",
  );

  const firstGap = first.askingPrice !== undefined && first.referencePrice !== undefined
    ? round(((first.askingPrice - first.referencePrice) / first.referencePrice) * 100, 2)
    : null;
  const secondGap = second.askingPrice !== undefined && second.referencePrice !== undefined
    ? round(((second.askingPrice - second.referencePrice) / second.referencePrice) * 100, 2)
    : null;

  const referenceGap = lowerIsBetterMetric(
    firstGap === null ? null : Math.abs(firstGap),
    secondGap === null ? null : Math.abs(secondGap),
    "distância percentual até a referência",
  );
  const monthlyEconomicCost = lowerIsBetterMetric(
    firstCosts?.monthlyEconomicCost ?? null,
    secondCosts?.monthlyEconomicCost ?? null,
    "custo econômico mensal estimado",
  );

  const limitations = [
    "Não existe vencedor geral: preço, custo mensal e desvio da referência são dimensões separadas.",
    "Referências e custos são dados fornecidos pelo usuário, não consultas externas verificadas.",
    "Não foram ponderados estado mecânico, quilometragem, versão, região, histórico, liquidez, documentação ou risco de reparos.",
    "Um preço menor ou custo estimado menor não comprova que o veículo seja a melhor compra.",
    ...(
      first.ownershipCosts
        ? getOwnershipCostWarnings(first.ownershipCosts).map((warning) => `Veículo A: ${warning}`)
        : []
    ),
    ...(
      second.ownershipCosts
        ? getOwnershipCostWarnings(second.ownershipCosts).map((warning) => `Veículo B: ${warning}`)
        : []
    ),
  ];

  return {
    first: { id: first.id, vehicle: { ...first.vehicle }, ownershipCosts: firstCosts },
    second: { id: second.id, vehicle: { ...second.vehicle }, ownershipCosts: secondCosts },
    askingPrice,
    referenceGap,
    monthlyEconomicCost,
    overallVerdict: "insufficient_data",
    limitations,
  };
}

function calculateCosts(input: OwnershipCostInput): OwnershipCostBreakdown {
  return calculateOwnershipCost(input);
}
