export type PricePosition =
  | "below_reference"
  | "near_reference"
  | "above_reference";

export interface PriceAnalysis {
  askingPrice: number;
  referencePrice: number;
  differenceAmount: number;
  differencePercent: number;
  position: PricePosition;
  tolerancePercent: number;
}

export function analyzeAskingPrice(
  askingPrice: number,
  referencePrice: number,
  tolerancePercent = 5,
): PriceAnalysis {
  if (!Number.isFinite(askingPrice) || askingPrice <= 0) {
    throw new Error("O preço anunciado deve ser um valor positivo.");
  }
  if (!Number.isFinite(referencePrice) || referencePrice <= 0) {
    throw new Error("O preço de referência deve ser um valor positivo.");
  }
  if (
    !Number.isFinite(tolerancePercent) ||
    tolerancePercent < 0 ||
    tolerancePercent > 100
  ) {
    throw new Error("A tolerância deve estar entre 0 e 100 por cento.");
  }

  const differenceAmount = askingPrice - referencePrice;
  const differencePercent = (differenceAmount / referencePrice) * 100;

  let position: PricePosition = "near_reference";
  if (differencePercent < -tolerancePercent) {
    position = "below_reference";
  } else if (differencePercent > tolerancePercent) {
    position = "above_reference";
  }

  return {
    askingPrice,
    referencePrice,
    differenceAmount: roundCurrency(differenceAmount),
    differencePercent: round(differencePercent, 2),
    position,
    tolerancePercent,
  };
}

function roundCurrency(value: number): number {
  return round(value, 2);
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
