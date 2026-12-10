import type { VehicleIdentity } from "../vehicle/types";

export type MechanicalSourceKind =
  | "manufacturer_bulletin"
  | "recall_notice"
  | "technical_document"
  | "inspection_report"
  | "professional_report"
  | "owner_report"
  | "forum_report"
  | "estimated"
  | "user_provided";

export type MechanicalEvidenceLevel =
  | "official_or_technical"
  | "observed_case"
  | "reported"
  | "unverified";

export type MechanicalSeverity = "low" | "moderate" | "high" | "critical";

export interface MechanicalSource {
  kind: MechanicalSourceKind;
  title: string;
  publisher: string;
  url: string;
  accessedAt: string;
  publishedAt?: string;
  country: string;
}

export interface MechanicalApplicability {
  make: string;
  model: string;
  modelYearFrom: number;
  modelYearTo: number;
  generation?: string;
  engineCode?: string;
}

export interface MechanicalRecurrence {
  sampleSize: number;
  observedCases: number;
  methodology: string;
  period?: string;
}

export interface MechanicalFinding {
  id: string;
  title: string;
  component: string;
  symptoms: string[];
  operatingConditions: string[];
  applicability: MechanicalApplicability;
  severity: MechanicalSeverity;
  severityBasis: string;
  source: MechanicalSource;
  recurrence?: MechanicalRecurrence;
  limitations: string[];
}

export interface MechanicalFindingAssessment {
  findingId: string;
  title: string;
  evidenceLevel: MechanicalEvidenceLevel;
  appliesToVehicle: boolean;
  severity: MechanicalSeverity;
  source: MechanicalSource;
  recurrence: MechanicalRecurrence | null;
  limitations: string[];
}

export interface RepairCostEstimate {
  currency: "BRL";
  minimum: number;
  reference: number;
  maximum: number;
  region: string;
  validAt: string;
  source: string;
  notes: string[];
}

export interface MaintenanceRecommendation {
  task: string;
  intervalKm?: number;
  intervalMonths?: number;
  applicability: MechanicalApplicability;
  source: MechanicalSource;
  notes: string[];
}

function requiredText(value: string, label: string): void {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${label} é obrigatório.`);
  }
}

function validDate(value: string, label: string): void {
  if (!value || !Number.isFinite(Date.parse(value))) {
    throw new Error(`${label} deve ser uma data válida.`);
  }
}

function validateSource(source: MechanicalSource): void {
  if (!["manufacturer_bulletin", "recall_notice", "technical_document", "inspection_report", "professional_report", "owner_report", "forum_report", "estimated", "user_provided"].includes(source.kind)) {
    throw new Error("Tipo de fonte mecânica inválido.");
  }
  requiredText(source.title, "Título da fonte");
  requiredText(source.publisher, "Publicador da fonte");
  requiredText(source.country, "País da fonte");
  if (typeof source.url !== "string" || !/^https:\/\/[^/\\s]+/i.test(source.url)) {
    throw new Error("A fonte precisa de uma URL HTTPS identificável.");
  }
  validDate(source.accessedAt, "Data de consulta da fonte");
  if (source.publishedAt !== undefined) validDate(source.publishedAt, "Data de publicação da fonte");
}

function validateApplicability(applicability: MechanicalApplicability): void {
  requiredText(applicability.make, "Marca aplicável");
  requiredText(applicability.model, "Modelo aplicável");
  if (
    !Number.isInteger(applicability.modelYearFrom) ||
    !Number.isInteger(applicability.modelYearTo) ||
    applicability.modelYearFrom < 1886 ||
    applicability.modelYearTo < applicability.modelYearFrom ||
    applicability.modelYearTo > 2200
  ) {
    throw new Error("Faixa de anos aplicável inválida.");
  }
}

export function validateMechanicalFinding(finding: MechanicalFinding): void {
  requiredText(finding.id, "Identificador do achado mecânico");
  requiredText(finding.title, "Título do achado mecânico");
  requiredText(finding.component, "Componente mecânico");
  requiredText(finding.severityBasis, "Critério de gravidade");
  if (!Array.isArray(finding.symptoms) || finding.symptoms.length === 0 ||
      finding.symptoms.some((item) => !item.trim())) {
    throw new Error("Informe ao menos um sintoma ou sinal observável.");
  }
  if (!Array.isArray(finding.operatingConditions) || finding.operatingConditions.length === 0 ||
      finding.operatingConditions.some((item) => !item.trim())) {
    throw new Error("Informe as condições em que o problema foi observado.");
  }
  if (!["low", "moderate", "high", "critical"].includes(finding.severity)) {
    throw new Error("Gravidade mecânica inválida.");
  }
  validateApplicability(finding.applicability);
  validateSource(finding.source);
  if (finding.recurrence) {
    const { sampleSize, observedCases, methodology } = finding.recurrence;
    if (!Number.isInteger(sampleSize) || sampleSize <= 0 ||
        !Number.isInteger(observedCases) || observedCases < 0 || observedCases > sampleSize) {
      throw new Error("A amostra de recorrência é inválida.");
    }
    requiredText(methodology, "Metodologia da recorrência");
  }
  if (!Array.isArray(finding.limitations)) {
    throw new Error("As limitações precisam ser uma lista.");
  }
}

export function classifyMechanicalEvidence(kind: MechanicalSourceKind): MechanicalEvidenceLevel {
  switch (kind) {
    case "manufacturer_bulletin":
    case "recall_notice":
    case "technical_document":
      return "official_or_technical";
    case "inspection_report":
    case "professional_report":
      return "observed_case";
    case "owner_report":
    case "forum_report":
      return "reported";
    case "estimated":
    case "user_provided":
      return "unverified";
  }
}

export function mechanicalFindingApplies(
  vehicle: VehicleIdentity,
  applicability: MechanicalApplicability,
  details: { generation?: string; engineCode?: string } = {},
): boolean {
  const same = (left: string, right: string) =>
    left.trim().toLocaleLowerCase("pt-BR") === right.trim().toLocaleLowerCase("pt-BR");

  if (!same(vehicle.make, applicability.make) || !same(vehicle.model, applicability.model)) return false;
  if (vehicle.modelYear < applicability.modelYearFrom || vehicle.modelYear > applicability.modelYearTo) return false;
  if (applicability.generation && (!details.generation || !same(details.generation, applicability.generation))) return false;
  if (applicability.engineCode && (!details.engineCode || !same(details.engineCode, applicability.engineCode))) return false;
  return true;
}

export function assessMechanicalFindings(
  vehicle: VehicleIdentity,
  findings: MechanicalFinding[],
  details: { generation?: string; engineCode?: string } = {},
): MechanicalFindingAssessment[] {
  return findings.map((finding) => {
    validateMechanicalFinding(finding);
    return {
      findingId: finding.id,
      title: finding.title,
      evidenceLevel: classifyMechanicalEvidence(finding.source.kind),
      appliesToVehicle: mechanicalFindingApplies(vehicle, finding.applicability, details),
      severity: finding.severity,
      source: { ...finding.source },
      recurrence: finding.recurrence ? { ...finding.recurrence } : null,
      limitations: [...finding.limitations],
    };
  });
}

export function validateRepairCostEstimate(estimate: RepairCostEstimate): void {
  if (estimate.currency !== "BRL") throw new Error("Moeda da estimativa deve ser BRL.");
  requiredText(estimate.region, "Região da estimativa");
  requiredText(estimate.source, "Fonte da estimativa");
  validDate(estimate.validAt, "Data de validade da estimativa");
  const values = [estimate.minimum, estimate.reference, estimate.maximum];
  if (values.some((value) => !Number.isFinite(value) || value < 0) ||
      estimate.minimum > estimate.reference || estimate.reference > estimate.maximum) {
    throw new Error("Faixa de custo inválida: mínimo ≤ referência ≤ máximo.");
  }
  if (!Array.isArray(estimate.notes)) throw new Error("As observações da estimativa precisam ser uma lista.");
}

export function validateMaintenanceRecommendation(item: MaintenanceRecommendation): void {
  requiredText(item.task, "Serviço de manutenção");
  validateApplicability(item.applicability);
  validateSource(item.source);
  if (item.intervalKm === undefined && item.intervalMonths === undefined) {
    throw new Error("Informe intervalo por quilometragem e/ou tempo.");
  }
  for (const interval of [item.intervalKm, item.intervalMonths]) {
    if (interval !== undefined && (!Number.isFinite(interval) || interval <= 0)) {
      throw new Error("Intervalos de manutenção precisam ser positivos e finitos.");
    }
  }
  if (!Array.isArray(item.notes)) throw new Error("As observações precisam ser uma lista.");
}
