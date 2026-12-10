import type { Evidence, MoneyRange, VehicleDossier, VehicleIdentity } from "../domain/vehicle/types";
import {
  analyzeAskingPrice,
  type PriceAnalysis,
} from "../domain/valuation/price-analysis";
import {
  calculateOwnershipCost,
  getOwnershipCostWarnings,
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

export type ReportFindingLevel = "info" | "attention";

export interface VehicleReport {
  headline: string;
  priceAssessment: string;
  dataCoverage: "insufficient";
  findings: Array<{ level: ReportFindingLevel; title: string; detail: string }>;
  nextSteps: string[];
}

export interface VehicleEvaluation {
  id: string;
  vehicle: VehicleIdentity;
  createdAt: string;
  askingPrice: number | null;
  priceAnalysis: PriceAnalysis | null;
  ownershipCosts: OwnershipCostBreakdown | null;
  dossier: VehicleDossier;
  report: VehicleReport;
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
  const ownershipCostWarnings = input.ownershipCosts
    ? getOwnershipCostWarnings(input.ownershipCosts)
    : [];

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
    ...ownershipCostWarnings,
  ];

  if (!priceAnalysis) {
    warnings.push("Comparação de preço indisponível: informe os dois valores.");
  }
  if (!ownershipCosts) {
    warnings.push("Custo de propriedade ainda não calculado.");
  }

  const findings: VehicleReport["findings"] = [
    {
      level: "attention",
      title: "Procedência ainda não investigada",
      detail: "Leilão, sinistro, restrições e débitos não foram consultados. Não é possível concluir que o veículo esteja livre de ocorrências.",
    },
    {
      level: "attention",
      title: "Preço de mercado não confirmado",
      detail: "A comparação disponível usa somente os valores informados. Não representa cotação FIPE nem pesquisa de anúncios equivalentes.",
    },
  ];

  if (priceAnalysis) {
    findings.push({
      level: "info",
      title: "Comparação matemática concluída",
      detail:
        priceAnalysis.position === "below_reference"
          ? "O valor informado está abaixo da referência informada. Isso não comprova oportunidade: investigue procedência, estado e condições da oferta."
          : priceAnalysis.position === "above_reference"
            ? "O valor informado está acima da referência informada. Compare anúncios equivalentes e considere estado, versão, região e histórico."
            : "O valor informado está próximo da referência informada, dentro da tolerância configurada. Isso não confirma que seja um preço justo de mercado.",
    });
  } else {
    findings.push({
      level: "attention",
      title: "Comparação de preço pendente",
      detail: "Informe preço anunciado e uma referência confiável para fazer a comparação matemática.",
    });
  }

  if (ownershipCosts) {
    findings.push({
      level: "info",
      title: "Custo de propriedade estimado",
      detail: "A estimativa mensal foi calculada com os valores fornecidos. Não inclui itens não informados, como estacionamento, lavagens, depreciação e eventuais reparos extraordinários.",
    });
  }

  for (const warning of ownershipCostWarnings) {
    findings.push({
      level: "attention",
      title: "Confira a quilometragem anual",
      detail: warning,
    });
  }

  const report: VehicleReport = {
    headline: "Ainda não há evidências suficientes para recomendar a compra.",
    priceAssessment: priceAnalysis
      ? priceAnalysis.position === "below_reference"
        ? "Abaixo da referência informada"
        : priceAnalysis.position === "above_reference"
          ? "Acima da referência informada"
          : "Próximo da referência informada"
      : "Preço ainda não comparado",
    dataCoverage: "insufficient",
    findings,
    nextSteps: [
      "Confirmar a identidade, versão e ano do veículo com os documentos.",
      "Consultar FIPE e comparar anúncios equivalentes da mesma versão e região.",
      "Verificar histórico de leilão, sinistro, restrições e débitos em fontes legítimas e autorizadas.",
      "Solicitar vistoria cautelar e inspeção mecânica independente antes de fechar negócio.",
      "Conferir documentação, titularidade e condições de pagamento presencialmente.",
    ],
  };

  return {
    id: input.id,
    vehicle,
    createdAt,
    askingPrice: input.askingPrice ?? null,
    priceAnalysis,
    ownershipCosts,
    dossier,
    report,
    warnings,
    dataStatus: "user_input_only",
  };
}
