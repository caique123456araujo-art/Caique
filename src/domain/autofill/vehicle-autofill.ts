import { parseBrazilianNumber } from "../numbers/parse-brazilian-number";
import type { OwnershipCostInput } from "../ownership/cost-calculator";

export type VehicleCategory = "hatch_sedan" | "suv" | "pickup" | "premium";

export interface OwnershipCostAutofill {
  values: Required<
    Pick<
      OwnershipCostInput,
      | "annualDistanceKm"
      | "fuelConsumptionKmPerLiter"
      | "fuelPricePerLiter"
      | "monthlyInsurance"
      | "annualIpva"
      | "annualMaintenance"
      | "annualLicensing"
      | "annualDepreciation"
    >
  >;
  assumptions: string[];
}

interface CategoryPreset {
  fuelConsumptionKmPerLiter: number;
  annualMaintenanceRate: number;
  annualInsuranceRate: number;
  annualDepreciationRate: number;
}

/**
 * Starting points for an editable estimate, not verified vehicle data.
 * The interface must label these values as estimates and let the user
 * replace every one of them before calculating.
 */
const CATEGORY_PRESETS: Record<VehicleCategory, CategoryPreset> = {
  hatch_sedan: {
    fuelConsumptionKmPerLiter: 11,
    annualMaintenanceRate: 0.03,
    annualInsuranceRate: 0.05,
    annualDepreciationRate: 0.08,
  },
  suv: {
    fuelConsumptionKmPerLiter: 9.5,
    annualMaintenanceRate: 0.035,
    annualInsuranceRate: 0.055,
    annualDepreciationRate: 0.09,
  },
  pickup: {
    fuelConsumptionKmPerLiter: 9,
    annualMaintenanceRate: 0.04,
    annualInsuranceRate: 0.06,
    annualDepreciationRate: 0.07,
  },
  premium: {
    fuelConsumptionKmPerLiter: 8,
    annualMaintenanceRate: 0.05,
    annualInsuranceRate: 0.07,
    annualDepreciationRate: 0.12,
  },
};

export const DEFAULT_ANNUAL_DISTANCE_KM = 12000;
export const DEFAULT_FUEL_PRICE_PER_LITER = 6.2;
export const DEFAULT_IPVA_RATE = 0.04;
export const DEFAULT_ANNUAL_LICENSING = 200;

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function maintenanceAgeFactor(modelYear: number, currentYear: number): number {
  const age = Math.max(0, currentYear - modelYear);
  if (age > 10) return 1.6;
  if (age > 5) return 1.25;
  return 1;
}

export function buildOwnershipCostAutofill(input: {
  vehiclePrice: number;
  category: VehicleCategory;
  modelYear: number;
  currentYear?: number;
}): OwnershipCostAutofill {
  if (!Number.isFinite(input.vehiclePrice) || input.vehiclePrice <= 0) {
    throw new Error("Informe o preço do veículo para preencher os custos automaticamente.");
  }
  if (!Number.isInteger(input.modelYear) || input.modelYear < 1886 || input.modelYear > 2200) {
    throw new Error("Informe um ano-modelo válido para preencher os custos automaticamente.");
  }

  const preset = CATEGORY_PRESETS[input.category];
  const currentYear = input.currentYear ?? new Date().getFullYear();
  const ageFactor = maintenanceAgeFactor(input.modelYear, currentYear);

  return {
    values: {
      annualDistanceKm: DEFAULT_ANNUAL_DISTANCE_KM,
      fuelConsumptionKmPerLiter: preset.fuelConsumptionKmPerLiter,
      fuelPricePerLiter: DEFAULT_FUEL_PRICE_PER_LITER,
      monthlyInsurance: roundMoney((input.vehiclePrice * preset.annualInsuranceRate) / 12),
      annualIpva: roundMoney(input.vehiclePrice * DEFAULT_IPVA_RATE),
      annualMaintenance: roundMoney(
        input.vehiclePrice * preset.annualMaintenanceRate * ageFactor,
      ),
      annualLicensing: DEFAULT_ANNUAL_LICENSING,
      annualDepreciation: roundMoney(input.vehiclePrice * preset.annualDepreciationRate),
    },
    assumptions: [
      "Valores estimados automaticamente e editáveis; não são cotação, tabela oficial nem dado verificado do veículo.",
      "IPVA estimado em 4% do preço informado. A alíquota real varia por estado, ano, combustível e isenções.",
      "Seguro, manutenção e depreciação estimados como percentual do preço, conforme a categoria escolhida.",
      "Consumo, preço do combustível, quilometragem anual e licenciamento usam valores iniciais genéricos.",
      "Financiamento, estacionamento e pedágios não são preenchidos porque dependem totalmente do usuário.",
    ],
  };
}

export interface ParsedVehicleListing {
  make?: string;
  model?: string;
  modelYear?: number;
  askingPrice?: number;
  odometerKm?: number;
}

const MAKES: Array<{ name: string; aliases: string[] }> = [
  { name: "Chevrolet", aliases: ["chevrolet", "gm"] },
  { name: "Volkswagen", aliases: ["volkswagen", "vw"] },
  { name: "Fiat", aliases: ["fiat"] },
  { name: "Ford", aliases: ["ford"] },
  { name: "Honda", aliases: ["honda"] },
  { name: "Toyota", aliases: ["toyota"] },
  { name: "Hyundai", aliases: ["hyundai"] },
  { name: "Jeep", aliases: ["jeep"] },
  { name: "Renault", aliases: ["renault"] },
  { name: "Nissan", aliases: ["nissan"] },
  { name: "Peugeot", aliases: ["peugeot"] },
  { name: "Citroën", aliases: ["citroen", "citroën"] },
  { name: "Mitsubishi", aliases: ["mitsubishi"] },
  { name: "Kia", aliases: ["kia"] },
  { name: "BMW", aliases: ["bmw"] },
  { name: "Mercedes-Benz", aliases: ["mercedes-benz", "mercedes benz", "mercedes"] },
  { name: "Audi", aliases: ["audi"] },
  { name: "Volvo", aliases: ["volvo"] },
  { name: "Land Rover", aliases: ["land rover"] },
  { name: "BYD", aliases: ["byd"] },
  { name: "GWM", aliases: ["gwm"] },
  { name: "Caoa Chery", aliases: ["caoa chery", "chery"] },
];

const MODELS = [
  "Corolla Cross", "T-Cross", "HR-V", "Onix Plus", "Onix", "HB20S", "HB20",
  "Polo", "Virtus", "Jetta", "Golf", "Argo", "Cronos", "Pulse", "Fastback",
  "Mobi", "Uno", "Toro", "Strada", "Saveiro", "Gol", "Voyage", "Fox",
  "Civic", "City", "Fit", "Accord", "Corolla", "Yaris", "Etios", "Hilux",
  "Compass", "Renegade", "Commander", "Creta", "Tucson", "Tracker", "Spin",
  "Prisma", "Cobalt", "Cruze", "S10", "Ranger", "Ka", "Fiesta", "EcoSport",
  "Kwid", "Sandero", "Logan", "Duster", "Captur", "Kicks", "Versa", "Sentra",
  "Frontier", "L200", "Pajero", "Outlander", "208", "2008", "C3", "C4 Cactus",
  "Nivus", "Taos", "Amarok", "Dolphin", "Song Plus", "Haval H6", "Tiggo",
];

function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findTerm(text: string, term: string): boolean {
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizeForSearch(term))}([^a-z0-9]|$)`);
  return pattern.test(text);
}

function parseListingPrice(text: string): number | undefined {
  const explicit = text.match(/R\$\s*([\d.]+(?:,\d{1,2})?)/i);
  if (explicit) {
    const value = parseBrazilianNumber(explicit[1]);
    return value > 0 ? value : undefined;
  }

  const thousands = text.match(/(?:^|\s)(\d{1,3}(?:[.,]\d)?)\s*mil(?:\s|reais|$)/i);
  if (thousands) {
    const value = parseBrazilianNumber(thousands[1]) * 1000;
    return value > 0 ? value : undefined;
  }

  return undefined;
}

function parseModelYear(text: string, currentYear: number): number | undefined {
  const pair = text.match(/\b(19\d{2}|20\d{2})\s*\/\s*(19\d{2}|20\d{2})\b/);
  if (pair) {
    const modelYear = Number(pair[2]);
    return modelYear <= currentYear + 1 ? modelYear : undefined;
  }

  const labelled = text.match(/(?:ano(?:-modelo)?|modelo)\s*:?\s*(19\d{2}|20\d{2})\b/i);
  const candidates = labelled
    ? [Number(labelled[1])]
    : Array.from(text.matchAll(/\b(19\d{2}|20\d{2})\b/g), (match) => Number(match[1]));
  return candidates.find((year) => year >= 1990 && year <= currentYear + 1);
}

function parseOdometerKm(text: string): number | undefined {
  const match = text.match(/([\d.]+(?:,\d+)?)\s*(?:km|quilometros|quilômetros)\b/i);
  if (!match) return undefined;
  const value = parseBrazilianNumber(match[1]);
  return value >= 0 ? value : undefined;
}

/**
 * Extracts only what the pasted listing actually says. It never treats the
 * odometer reading as annual distance and never invents a reference price.
 */
export function parseVehicleListingText(
  text: string,
  currentYear = new Date().getFullYear(),
): ParsedVehicleListing {
  const cleaned = text.trim();
  if (!cleaned) return {};

  const searchable = normalizeForSearch(cleaned);
  const make = MAKES.find((candidate) =>
    candidate.aliases.some((alias) => findTerm(searchable, alias)),
  )?.name;
  const model = MODELS.find((candidate) => findTerm(searchable, candidate));

  return {
    ...(make ? { make } : {}),
    ...(model ? { model } : {}),
    ...(parseModelYear(cleaned, currentYear)
      ? { modelYear: parseModelYear(cleaned, currentYear) }
      : {}),
    ...(parseListingPrice(cleaned) ? { askingPrice: parseListingPrice(cleaned) } : {}),
    ...(parseOdometerKm(cleaned) !== undefined
      ? { odometerKm: parseOdometerKm(cleaned) }
      : {}),
  };
}
