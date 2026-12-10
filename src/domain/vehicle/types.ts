export type EvidenceStatus =
  | "verified"
  | "user_provided"
  | "estimated"
  | "partial"
  | "unavailable"
  | "not_consulted"
  | "not_applicable";

export interface Evidence<T> {
  status: EvidenceStatus;
  value: T | null;
  source: string | null;
  consultedAt: string | null;
  notes: string[];
}

export interface VehicleIdentity {
  make: string;
  model: string;
  modelYear: number;
  manufactureYear?: number;
  trim?: string;
  fuel?: string;
  transmission?: string;
}

export interface MoneyRange {
  currency: "BRL";
  minimum: number;
  reference: number;
  maximum: number;
}

export interface VehicleDossier {
  id: string;
  vehicle: VehicleIdentity;
  createdAt: string;
  updatedAt: string;
  askingPrice: Evidence<number>;
  referencePrice: Evidence<MoneyRange>;
  marketPrice: Evidence<MoneyRange>;
  auctionHistory: Evidence<boolean>;
  accidentHistory: Evidence<boolean>;
  restrictions: Evidence<string[]>;
  debts: Evidence<number>;
}

export interface VehicleSearchInput {
  query: string;
  make?: string;
  model?: string;
  modelYear?: number;
}
