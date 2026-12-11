import type { VehicleIdentity } from "../domain/vehicle/types";
import {
  assessMechanicalFindings,
  type MechanicalFinding,
  type MechanicalFindingAssessment,
} from "../domain/mechanical/mechanical-knowledge";

export interface InvestigateMechanicalKnowledgeInput {
  vehicle: VehicleIdentity;
  findings: MechanicalFinding[];
  generation?: string;
  engineCode?: string;
}

export interface MechanicalKnowledgeReport {
  vehicle: VehicleIdentity;
  applicableFindings: MechanicalFindingAssessment[];
  otherApplicabilityFindings: MechanicalFindingAssessment[];
  evidenceCounts: {
    officialOrTechnical: number;
    observedCase: number;
    reported: number;
    unverified: number;
  };
  coverage: "no_catalog_entries" | "no_matching_entries" | "matching_entries";
  headline: string;
  limitations: string[];
  nextSteps: string[];
}

/**
 * Organiza achados mecânicos previamente documentados para um veículo.
 * Não pesquisa fontes externas, não diagnostica o veículo individual e não
 * interpreta ausência de registros como ausência de defeitos.
 */
export function investigateMechanicalKnowledge(
  input: InvestigateMechanicalKnowledgeInput,
): MechanicalKnowledgeReport {
  if (!input || typeof input !== "object") {
    throw new Error("Informe os dados da investigação mecânica.");
  }
  if (!input.vehicle || typeof input.vehicle !== "object") {
    throw new Error("Informe a identidade do veículo para a investigação mecânica.");
  }
  if (
    typeof input.vehicle.make !== "string" ||
    typeof input.vehicle.model !== "string" ||
    !input.vehicle.make.trim() ||
    !input.vehicle.model.trim()
  ) {
    throw new Error("Informe marca e modelo para investigar conhecimento mecânico.");
  }
  if (!Number.isInteger(input.vehicle.modelYear) ||
      input.vehicle.modelYear < 1886 || input.vehicle.modelYear > 2200) {
    throw new Error("Informe um ano-modelo válido para a investigação mecânica.");
  }
  if (!Array.isArray(input.findings)) {
    throw new Error("A base de achados mecânicos precisa ser uma lista.");
  }
  if (input.findings.some((finding) => !finding || typeof finding !== "object")) {
    throw new Error("A base contém um registro mecânico inválido.");
  }

  const ids = input.findings.map((finding) => finding.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error("A base contém identificadores de achados mecânicos duplicados.");
  }

  const assessments = assessMechanicalFindings(
    input.vehicle,
    input.findings,
    { generation: input.generation, engineCode: input.engineCode },
  );
  const applicableFindings = assessments.filter((item) => item.appliesToVehicle);
  const otherApplicabilityFindings = assessments.filter((item) => !item.appliesToVehicle);

  const evidenceCounts = {
    officialOrTechnical: 0,
    observedCase: 0,
    reported: 0,
    unverified: 0,
  };
  for (const finding of applicableFindings) {
    switch (finding.evidenceLevel) {
      case "official_or_technical":
        evidenceCounts.officialOrTechnical += 1;
        break;
      case "observed_case":
        evidenceCounts.observedCase += 1;
        break;
      case "reported":
        evidenceCounts.reported += 1;
        break;
      case "unverified":
        evidenceCounts.unverified += 1;
        break;
    }
  }

  const coverage = input.findings.length === 0
    ? "no_catalog_entries"
    : applicableFindings.length === 0
      ? "no_matching_entries"
      : "matching_entries";

  const headline = coverage === "no_catalog_entries"
    ? "Ainda não há registros mecânicos cadastrados para consultar."
    : coverage === "no_matching_entries"
      ? "Nenhum registro da base correspondeu à configuração informada."
      : `${applicableFindings.length} registro(s) mecânico(s) correspondem à configuração informada.`;

  const limitations = [
    "A base recebida é a única fonte analisada; esta função não realiza buscas externas.",
    "O nível de evidência deriva do tipo de fonte cadastrado; a autenticidade, a autoridade do publicador e o conteúdo original precisam ser verificados na curadoria e não são validados por esta função.",
    "Correspondência por marca, modelo, ano, geração e motor não comprova que este veículo individual tenha o problema.",
    "A ausência de registros correspondentes não significa ausência de defeitos, recalls ou histórico de reparos.",
    "Relatos de proprietários e fóruns permanecem relatos; não são convertidos em defeitos confirmados.",
    "A gravidade descreve o achado documentado e não representa diagnóstico do veículo individual.",
  ];

  const nextSteps = applicableFindings.length > 0
    ? [
        "Confira a fonte original, a data e as limitações de cada registro.",
        "Compare sintomas e condições descritos com o veículo real, sem presumir que sejam equivalentes.",
        "Solicite inspeção presencial independente dos componentes relevantes antes da compra.",
      ]
    : [
        "Não interprete a ausência de correspondências como aprovação mecânica.",
        "Solicite inspeção presencial independente e consulte boletins e recalls em fontes oficiais.",
        "Confirme geração, motorização e versão nos documentos do veículo.",
      ];

  return {
    vehicle: { ...input.vehicle },
    applicableFindings,
    otherApplicabilityFindings,
    evidenceCounts,
    coverage,
    headline,
    limitations,
    nextSteps,
  };
}
