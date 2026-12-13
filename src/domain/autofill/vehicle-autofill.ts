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
  fipePrice?: number;
  odometerKm?: number;
  fuel?: string;
  transmission?: string;
  category?: VehicleCategory;
  color?: string;
  doors?: number;
  plate?: string;
  phone?: string;
  notes?: string;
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
  { name: "Ram", aliases: ["ram"] },
  { name: "Porsche", aliases: ["porsche"] },
];

const MODELS = [
  "Corolla Cross", "T-Cross", "HR-V", "Onix Plus", "Onix", "HB20S", "HB20",
  "320i", "330i", "X1", "X3", "X5", "225i", "C180", "C200", "GLA", "A3", "Q3", "Q5",
  "Polo", "Virtus", "Jetta", "Golf", "Argo", "Cronos", "Pulse", "Fastback",
  "Mobi", "Uno", "Toro", "Strada", "Saveiro", "Gol", "Voyage", "Fox",
  "Civic", "City", "Fit", "Accord", "Corolla", "Yaris", "Etios", "Hilux",
  "Compass", "Renegade", "Commander", "Creta", "Tucson", "Tracker", "Spin",
  "Prisma", "Cobalt", "Cruze", "S10", "Ranger", "Ka", "Fiesta", "EcoSport",
  "Kwid", "Sandero", "Logan", "Duster", "Captur", "Kicks", "Versa", "Sentra",
  "Frontier", "L200", "Pajero", "Outlander", "208", "2008", "C3", "C4 Cactus",
  "Nivus", "Taos", "Amarok", "Dolphin", "Song Plus", "Haval H6", "Tiggo",
  "SW4", "Trailblazer", "Montana", "Oroch", "Fiorino", "Partner", "Master",
];

const SUV_MODELS = new Set([
  "Corolla Cross", "T-Cross", "HR-V", "Compass", "Renegade", "Commander",
  "Creta", "Tucson", "Tracker", "EcoSport", "Duster", "Captur", "Kicks",
  "2008", "C4 Cactus", "Nivus", "Taos", "Song Plus", "Haval H6", "Tiggo",
  "X1", "X3", "X5", "GLA", "Q3", "Q5", "SW4", "Trailblazer", "Pajero", "Outlander",
]);
const PICKUP_MODELS = new Set([
  "Toro", "Strada", "Saveiro", "Hilux", "S10", "Ranger", "Frontier", "L200",
  "Amarok", "Montana", "Oroch",
]);
const PREMIUM_MAKES = new Set(["BMW", "Mercedes-Benz", "Audi", "Volvo", "Land Rover", "Porsche"]);

function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findTermIndex(text: string, term: string): number {
  const pattern = new RegExp(`(^|[^a-z0-9])(${escapeRegExp(normalizeForSearch(term))})([^a-z0-9]|[a-z](?=[^a-z0-9]|$)|$)`);
  const match = pattern.exec(text);
  return match ? match.index + match[1].length : -1;
}

function parseMoneyAfterLabel(text: string, label: string): number | undefined {
  const pattern = new RegExp(`${label}[^0-9]{0,24}R\\$\\s*([\\d.]+(?:,\\d{1,2})?)`, "i");
  const match = text.match(pattern);
  if (!match) return undefined;
  const value = parseBrazilianNumber(match[1]);
  return value > 0 ? value : undefined;
}

function parseListingPrice(text: string, fipePrice?: number): number | undefined {
  const explicit = Array.from(text.matchAll(/R\$\s*([\d.]+(?:,\d{1,2})?)/gi))
    .map((match) => parseBrazilianNumber(match[1]))
    .filter((value) => value > 0 && value !== fipePrice);
  if (explicit.length) return explicit[0];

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

function parseFuel(searchable: string): string | undefined {
  if (/\b(flex|a\.flex|econoflex)\b/.test(searchable)) return "Flex";
  if (/\bdiesel\b/.test(searchable)) return "Diesel";
  if (/\b(hibrido|hybrid)\b/.test(searchable)) return "Híbrido";
  if (/\b(eletrico|electric)\b/.test(searchable)) return "Elétrico";
  if (/\b(etanol|alcool)\b/.test(searchable)) return "Etanol";
  if (/\bgasolina\b/.test(searchable)) return "Gasolina";
  return undefined;
}

function parseTransmission(searchable: string): string | undefined {
  if (/\b(automatizada|automatizado)\b/.test(searchable)) return "Automatizada";
  if (/\b(automatica|automatico|aut\.|cvt)\b/.test(searchable)) return "Automática";
  if (/\b(manual|mecanica|mecanico|mec\.)\b/.test(searchable)) return "Manual";
  return undefined;
}

function parseColor(searchable: string): string | undefined {
  const colors = ["branco", "preto", "prata", "cinza", "vermelho", "azul", "verde", "amarelo", "marrom", "bege", "dourado", "laranja"];
  const found = colors.find((color) => findTermIndex(searchable, color) >= 0);
  return found ? found[0].toUpperCase() + found.slice(1) : undefined;
}

function inferCategory(make?: string, model?: string): VehicleCategory | undefined {
  if (make && PREMIUM_MAKES.has(make)) return "premium";
  if (model && PICKUP_MODELS.has(model)) return "pickup";
  if (model && SUV_MODELS.has(model)) return "suv";
  if (make || model) return "hatch_sedan";
  return undefined;
}

function modelWithTrim(original: string, searchable: string, model?: string): string | undefined {
  if (!model) return undefined;
  const index = findTermIndex(searchable, model);
  if (index < 0) return model;
  const after = original.slice(index + model.length, index + model.length + 70);
  const trimMatch = after.match(
    /^\s+((?:[A-Za-z0-9À-ÿ./-]+)(?:\s+(?:[A-Za-z0-9À-ÿ./-]+)){0,5}?)(?=\s+(?:19|20)\d{2}\b|,|\n|;|\s+-\s|$)/,
  );
  const stopWords = new Set(["por", "r$", "flex", "diesel", "gasolina", "automatica", "automática", "manual", "km", "mil", "reais"]);
  const trim = trimMatch?.[1]
    ?.split(/\s+/)
    .filter((word) => !/^(19|20)\d{2}$/.test(word) && !/^\d+$/.test(word) && !stopWords.has(word.toLocaleLowerCase("pt-BR")))
    .join(" ")
    .trim();
  return trim && trim.length <= 45 ? `${model} ${trim}` : model;
}

/**
 * Extracts only what the pasted listing actually says. It never treats the
 * odometer reading as annual distance and never invents a reference price:
 * FIPE is returned only when the listing itself labels it.
 */
export function parseVehicleListingText(
  text: string,
  currentYear = new Date().getFullYear(),
): ParsedVehicleListing {
  const cleaned = text.trim();
  if (!cleaned) return {};
  const searchable = normalizeForSearch(cleaned);
  const make = MAKES.find((candidate) =>
    candidate.aliases.some((alias) => findTermIndex(searchable, alias) >= 0),
  )?.name;
  const baseModel = MODELS.find((candidate) => findTermIndex(searchable, candidate) >= 0);
  const model = modelWithTrim(cleaned, searchable, baseModel);
  const fipePrice = parseMoneyAfterLabel(cleaned, "fipe");
  const plate = cleaned.match(/\b[A-Za-z]{3}-?\d[A-Za-z0-9]\d{2}\b/)?.[0]?.toUpperCase();
  const phone = cleaned.match(/(?:\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[- ]?\d{4}\b/)?.[0];
  const doorsMatch = searchable.match(/\b([234])\s*(?:p|portas)\b/);
  const noteParts = [
    /revisoes na (css|concessionaria)/.test(searchable) ? "Revisões na concessionária" : undefined,
    /ipva[^.]{0,20}pago/.test(searchable) ? "IPVA pago" : undefined,
    /\bmanual\b/.test(searchable) && !/cambio manual/.test(searchable) ? "Manual" : undefined,
    /chave reserva/.test(searchable) ? "Chave reserva" : undefined,
    /unico dono/.test(searchable) ? "Único dono" : undefined,
    /sem detalhes|impecavel/.test(searchable) ? "Sem detalhes" : undefined,
  ].filter(Boolean);

  return {
    ...(make ? { make } : {}),
    ...(model ? { model } : {}),
    ...(parseModelYear(cleaned, currentYear)
      ? { modelYear: parseModelYear(cleaned, currentYear) }
      : {}),
    ...(parseListingPrice(cleaned, fipePrice)
      ? { askingPrice: parseListingPrice(cleaned, fipePrice) }
      : {}),
    ...(fipePrice ? { fipePrice } : {}),
    ...(parseOdometerKm(cleaned) !== undefined
      ? { odometerKm: parseOdometerKm(cleaned) }
      : {}),
    ...(parseFuel(searchable) ? { fuel: parseFuel(searchable) } : {}),
    ...(parseTransmission(searchable) ? { transmission: parseTransmission(searchable) } : {}),
    ...(inferCategory(make, baseModel) ? { category: inferCategory(make, baseModel) } : {}),
    ...(parseColor(searchable) ? { color: parseColor(searchable) } : {}),
    ...(doorsMatch ? { doors: Number(doorsMatch[1]) } : {}),
    ...(plate ? { plate } : {}),
    ...(phone ? { phone } : {}),
    ...(noteParts.length ? { notes: noteParts.join(", ") } : {}),
  };
}
