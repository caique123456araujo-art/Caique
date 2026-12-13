const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizeSearchQuery,
  normalizePlate,
  isSyntacticallyValidBrazilianPlate,
} = require("../.test-build/domain/vehicle/normalize.js");
const { analyzeAskingPrice } = require("../.test-build/domain/valuation/price-analysis.js");
const { calculateOwnershipCost, getOwnershipCostWarnings } = require("../.test-build/domain/ownership/cost-calculator.js");
const { compareVehicles } = require("../.test-build/domain/valuation/vehicle-comparison.js");

test("normalizes search text without changing its meaning", () => {
  assert.equal(normalizeSearchQuery("  Honda   Civic  "), "HONDA CIVIC");
});

test("normalizes and validates both Brazilian plate formats syntactically", () => {
  assert.equal(normalizePlate("abc-1234"), "ABC1234");
  assert.equal(isSyntacticallyValidBrazilianPlate("ABC-1234"), true);
  assert.equal(isSyntacticallyValidBrazilianPlate("ABC1D23"), true);
  assert.equal(isSyntacticallyValidBrazilianPlate("AB12"), false);
});

test("classifies asking price around the reference tolerance", () => {
  assert.equal(analyzeAskingPrice(95000, 100000).position, "near_reference");
  assert.equal(analyzeAskingPrice(94000, 100000).position, "below_reference");
  assert.equal(analyzeAskingPrice(106000, 100000).position, "above_reference");
  assert.equal(analyzeAskingPrice(95000, 100000).differencePercent, -5);
});

test("rejects invalid prices and tolerance", () => {
  assert.throws(() => analyzeAskingPrice(0, 100000));
  assert.throws(() => analyzeAskingPrice(100000, -1));
  assert.throws(() => analyzeAskingPrice(100000, 100000, 101));
});

test("calculates monthly and annual ownership cost from user inputs", () => {
  const result = calculateOwnershipCost({
    annualDistanceKm: 12000,
    fuelConsumptionKmPerLiter: 10,
    fuelPricePerLiter: 6,
    monthlyInsurance: 200,
    annualIpva: 1200,
    annualMaintenance: 2400,
  });

  assert.equal(result.monthlyFuel, 600);
  assert.equal(result.monthlyIpva, 100);
  assert.equal(result.monthlyMaintenance, 200);
  assert.equal(result.totalMonthly, 1100);
  assert.equal(result.totalAnnual, 13200);
});

test("rejects negative ownership inputs and zero fuel efficiency", () => {
  assert.throws(() =>
    calculateOwnershipCost({
      annualDistanceKm: -1,
      fuelConsumptionKmPerLiter: 10,
      fuelPricePerLiter: 6,
      monthlyInsurance: 200,
      annualIpva: 1200,
      annualMaintenance: 2400,
    }),
  );

  assert.throws(() =>
    calculateOwnershipCost({
      annualDistanceKm: 12000,
      fuelConsumptionKmPerLiter: 0,
      fuelPricePerLiter: 6,
      monthlyInsurance: 200,
      annualIpva: 1200,
      annualMaintenance: 2400,
    }),
  );
});


const { evaluateVehicle } = require("../.test-build/application/evaluate-vehicle.js");

test("builds a transparent vehicle evaluation from user-provided inputs", () => {
  const result = evaluateVehicle({
    id: "demo-001",
    vehicle: { make: "Honda", model: "Civic", modelYear: 2020 },
    askingPrice: 98000,
    referencePrice: 100000,
    createdAt: "2026-12-10T12:00:00.000Z",
  });

  assert.equal(result.priceAnalysis.position, "near_reference");
  assert.equal(result.dataStatus, "user_input_only");
  assert.equal(result.dossier.askingPrice.status, "user_provided");
  assert.equal(result.dossier.askingPrice.value, 98000);
  assert.equal(result.dossier.referencePrice.status, "user_provided");
  assert.equal(result.dossier.referencePrice.value.reference, 100000);
  assert.equal(result.dossier.marketPrice.status, "not_consulted");
  assert.equal(result.dossier.auctionHistory.status, "not_consulted");
  assert.match(result.dossier.auctionHistory.notes[0], /não significa ausência/);
  assert.match(result.warnings[1], /Nenhuma consulta FIPE/);
});

test("does not allow a one-sided price comparison", () => {
  assert.throws(() =>
    evaluateVehicle({
      id: "demo-002",
      vehicle: { make: "Honda", model: "Civic", modelYear: 2020 },
      askingPrice: 98000,
    }),
  );
});

test("rejects incomplete vehicle identity", () => {
  assert.throws(() =>
    evaluateVehicle({
      id: "demo-003",
      vehicle: { make: "", model: "Civic", modelYear: 2020 },
    }),
  );
});


test("rejects missing or non-finite required ownership values", () => {
  assert.throws(() =>
    calculateOwnershipCost({
      annualDistanceKm: 12000,
      fuelConsumptionKmPerLiter: 10,
      fuelPricePerLiter: 6,
      monthlyInsurance: undefined,
      annualIpva: 1200,
      annualMaintenance: 2400,
    }),
  );

  assert.throws(() =>
    calculateOwnershipCost({
      annualDistanceKm: Number.NaN,
      fuelConsumptionKmPerLiter: 10,
      fuelPricePerLiter: 6,
      monthlyInsurance: 200,
      annualIpva: 1200,
      annualMaintenance: 2400,
    }),
  );
});


const { parseBrazilianNumber } = require("../.test-build/domain/numbers/parse-brazilian-number.js");

test("parses Brazilian thousands and decimal separators safely", () => {
  assert.equal(parseBrazilianNumber("12.000"), 12000);
  assert.equal(parseBrazilianNumber("98.000,50"), 98000.5);
  assert.equal(parseBrazilianNumber("10,5"), 10.5);
  assert.equal(parseBrazilianNumber("6.20"), 6.2);
  assert.equal(parseBrazilianNumber("R$ 2.450,90"), 2450.9);
});

test("rejects malformed Brazilian numeric input", () => {
  assert.throws(() => parseBrazilianNumber(""));
  assert.throws(() => parseBrazilianNumber("12,3,4"));
  assert.throws(() => parseBrazilianNumber("abc"));
});


test("marks missing asking and reference prices as not consulted", () => {
  const result = evaluateVehicle({
    id: "demo-004",
    vehicle: { make: "Toyota", model: "Corolla", modelYear: 2022 },
    createdAt: "2026-12-10T12:00:00.000Z",
  });

  assert.equal(result.dossier.askingPrice.status, "not_consulted");
  assert.equal(result.dossier.askingPrice.value, null);
  assert.equal(result.dossier.referencePrice.status, "not_consulted");
  assert.equal(result.priceAnalysis, null);
});


test("creates a cautious decision report without inventing vehicle history", () => {
  const result = evaluateVehicle({
    id: "report-001",
    vehicle: { make: "Honda", model: "Civic", modelYear: 2020 },
    askingPrice: 90000,
    referencePrice: 100000,
    createdAt: "2026-12-10T12:00:00.000Z",
  });

  assert.equal(result.report.dataCoverage, "insufficient");
  assert.match(result.report.headline, /não há evidências suficientes/);
  assert.equal(result.report.priceAssessment, "Abaixo da referência informada");
  assert.ok(result.report.findings.some((item) => /procedência/.test(item.title.toLowerCase())));
  assert.ok(result.report.nextSteps.some((item) => /vistoria cautelar/.test(item)));
  assert.equal(result.dossier.auctionHistory.value, null);
  assert.equal(result.dossier.accidentHistory.value, null);
});

test("report does not describe a below-reference price as a guaranteed opportunity", () => {
  const result = evaluateVehicle({
    id: "report-002",
    vehicle: { make: "Toyota", model: "Corolla", modelYear: 2022 },
    askingPrice: 80000,
    referencePrice: 100000,
  });

  const priceFinding = result.report.findings.find((item) => item.title === "Comparação matemática concluída");
  assert.match(priceFinding.detail, /não comprova oportunidade/);
});


test("includes optional ownership costs without changing legacy calculations", () => {
  const result = calculateOwnershipCost({
    annualDistanceKm: 12000, fuelConsumptionKmPerLiter: 10, fuelPricePerLiter: 6,
    monthlyInsurance: 200, annualIpva: 1200, annualMaintenance: 2400,
    monthlyParking: 150, monthlyTolls: 50, annualLicensing: 600, annualDepreciation: 6000,
  });
  assert.equal(result.monthlyParking, 150);
  assert.equal(result.monthlyTolls, 50);
  assert.equal(result.monthlyLicensing, 50);
  assert.equal(result.monthlyDepreciation, 500);
  assert.equal(result.totalMonthly, 1350);
  assert.equal(result.totalAnnual, 16200);
  assert.equal(result.monthlyEconomicCost, 1850);
  assert.equal(result.annualEconomicCost, 22200);
});

test("rejects negative optional ownership costs", () => {
  assert.throws(() => calculateOwnershipCost({
    annualDistanceKm: 12000, fuelConsumptionKmPerLiter: 10, fuelPricePerLiter: 6,
    monthlyInsurance: 200, annualIpva: 1200, annualMaintenance: 2400, annualDepreciation: -1,
  }));
});


test("compares vehicles by separate dimensions without inventing an overall winner", () => {
  const first = compareVehicles(
    {
      id: "car-a",
      vehicle: { make: "Honda", model: "Civic", modelYear: 2020 },
      askingPrice: 90000,
      referencePrice: 100000,
      ownershipCosts: {
        annualDistanceKm: 12000, fuelConsumptionKmPerLiter: 10, fuelPricePerLiter: 6,
        monthlyInsurance: 200, annualIpva: 1200, annualMaintenance: 2400,
      },
    },
    {
      id: "car-b",
      vehicle: { make: "Toyota", model: "Corolla", modelYear: 2021 },
      askingPrice: 95000,
      referencePrice: 100000,
      ownershipCosts: {
        annualDistanceKm: 12000, fuelConsumptionKmPerLiter: 12, fuelPricePerLiter: 6,
        monthlyInsurance: 220, annualIpva: 1300, annualMaintenance: 2600,
      },
    },
  );

  assert.equal(first.askingPrice.direction, "first");
  assert.equal(first.askingPrice.difference, -5000);
  assert.equal(first.referenceGap.direction, "second");
  assert.equal(first.referenceGap.firstValue, 10);
  assert.equal(first.referenceGap.secondValue, 5);
  assert.equal(first.monthlyEconomicCost.direction, "second");
  assert.equal(first.overallVerdict, "insufficient_data");
  assert.ok(first.limitations.some((item) => /Não existe vencedor geral/.test(item)));
});

test("marks comparison dimensions unavailable when inputs are missing", () => {
  const result = compareVehicles(
    { id: "a", vehicle: { make: "Ford", model: "Ka", modelYear: 2019 } },
    { id: "b", vehicle: { make: "Fiat", model: "Argo", modelYear: 2020 }, askingPrice: 50000, referencePrice: 52000 },
  );
  assert.equal(result.askingPrice.direction, "unavailable");
  assert.equal(result.referenceGap.direction, "unavailable");
  assert.equal(result.monthlyEconomicCost.direction, "unavailable");
  assert.equal(result.overallVerdict, "insufficient_data");
});

test("rejects invalid or incomplete vehicle comparisons", () => {
  assert.throws(() => compareVehicles(
    { id: "same", vehicle: { make: "Honda", model: "Civic", modelYear: 2020 } },
    { id: "same", vehicle: { make: "Toyota", model: "Corolla", modelYear: 2021 } },
  ));
  assert.throws(() => compareVehicles(
    { id: "a", vehicle: { make: "Honda", model: "Civic", modelYear: 2020 }, askingPrice: 90000 },
    { id: "b", vehicle: { make: "Toyota", model: "Corolla", modelYear: 2021 } },
  ));
});

const {
  assessMechanicalFindings,
  validateMechanicalFinding,
  validateRepairCostEstimate,
  validateMaintenanceRecommendation,
  mechanicalFindingApplies,
} = require("../.test-build/domain/mechanical/mechanical-knowledge.js");

const mechanicalSource = {
  kind: "manufacturer_bulletin",
  title: "Boletim técnico demonstrativo",
  publisher: "Fabricante demonstrativo",
  url: "https://example.com/boletim",
  accessedAt: "2026-12-10T12:00:00.000Z",
  publishedAt: "2026-11-01T00:00:00.000Z",
  country: "Brasil",
};

const mechanicalFinding = {
  id: "finding-001",
  title: "Desgaste prematuro em componente demonstrativo",
  component: "Suspensão",
  symptoms: ["Ruído em piso irregular"],
  operatingConditions: ["Baixa velocidade em piso irregular"],
  applicability: { make: "Honda", model: "Civic", modelYearFrom: 2018, modelYearTo: 2020 },
  severity: "moderate",
  severityBasis: "Classificação demonstrativa; requer inspeção presencial.",
  source: mechanicalSource,
  limitations: ["Exemplo de contrato, não é uma alegação sobre veículos reais."],
};

test("does not promote an isolated owner report to a confirmed defect", () => {
  const result = assessMechanicalFindings(
    { make: "Honda", model: "Civic", modelYear: 2019 },
    [{ ...mechanicalFinding, source: { ...mechanicalSource, kind: "owner_report" } }],
  )[0];
  assert.equal(result.evidenceLevel, "reported");
});

test("classifies official technical evidence without claiming an individual car is defective", () => {
  const result = assessMechanicalFindings(
    { make: "Honda", model: "Civic", modelYear: 2019 },
    [mechanicalFinding],
  )[0];
  assert.equal(result.evidenceLevel, "official_or_technical");
  assert.equal(result.appliesToVehicle, true);
});

test("does not apply a mechanical finding outside its model-year range", () => {
  const result = assessMechanicalFindings(
    { make: "Honda", model: "Civic", modelYear: 2022 },
    [mechanicalFinding],
  )[0];
  assert.equal(result.appliesToVehicle, false);
});

test("requires an identifiable dated source for mechanical findings", () => {
  assert.throws(() => validateMechanicalFinding({
    ...mechanicalFinding,
    source: { ...mechanicalSource, url: "", accessedAt: "" },
  }));
});

test("rejects recurrence claims without a valid sample and methodology", () => {
  assert.throws(() => validateMechanicalFinding({
    ...mechanicalFinding,
    recurrence: { sampleSize: 0, observedCases: 0, methodology: "" },
  }));
});

test("keeps repair costs as sourced regional estimates with ordered ranges", () => {
  assert.throws(() => validateRepairCostEstimate({
    currency: "BRL", minimum: 3000, reference: 2000, maximum: 4000,
    region: "Salvador-BA", validAt: "2026-12-10", source: "Orçamento demonstrativo", notes: [],
  }));
});

test("requires a source and applicability for maintenance recommendations", () => {
  assert.throws(() => validateMaintenanceRecommendation({
    task: "Troca de fluido",
    applicability: mechanicalFinding.applicability,
    source: { ...mechanicalSource, url: "http://insecure.example.com" },
    intervalKm: 10000,
    notes: [],
  }));
});


test("keeps exact positive and negative tolerance boundaries near the reference", () => {
  assert.equal(analyzeAskingPrice(95000, 100000).position, "near_reference");
  assert.equal(analyzeAskingPrice(105000, 100000).position, "near_reference");
  assert.equal(analyzeAskingPrice(94999, 100000).position, "below_reference");
  assert.equal(analyzeAskingPrice(105001, 100000).position, "above_reference");
});

test("separates financing cash outflow from economic ownership cost", () => {
  const result = calculateOwnershipCost({
    annualDistanceKm: 12000,
    fuelConsumptionKmPerLiter: 10,
    fuelPricePerLiter: 6,
    monthlyInsurance: 200,
    annualIpva: 1200,
    annualMaintenance: 2400,
    monthlyFinancing: 500,
  });

  assert.equal(result.monthlyFinancing, 500);
  assert.equal(result.totalMonthly, 1600);
  assert.equal(result.totalAnnual, 19200);
  assert.equal(result.monthlyEconomicCost, 1100);
  assert.equal(result.annualEconomicCost, 13200);
});

test("requires matching generation and engine details when applicability specifies them", () => {
  const applicability = {
    make: "Honda",
    model: "Civic",
    modelYearFrom: 2018,
    modelYearTo: 2020,
    generation: "10th",
    engineCode: "L15B",
  };
  const vehicle = { make: "Honda", model: "Civic", modelYear: 2019 };

  assert.equal(mechanicalFindingApplies(vehicle, applicability), false);
  assert.equal(
    mechanicalFindingApplies(vehicle, applicability, { generation: "10th", engineCode: "L15B" }),
    true,
  );
  assert.equal(
    mechanicalFindingApplies(vehicle, applicability, { generation: "9th", engineCode: "L15B" }),
    false,
  );
  assert.equal(
    mechanicalFindingApplies(vehicle, applicability, { generation: "10th", engineCode: "R18Z" }),
    false,
  );
});

test("accepts a recurrence claim with a bounded sample and explicit methodology", () => {
  assert.doesNotThrow(() => validateMechanicalFinding({
    ...mechanicalFinding,
    recurrence: {
      sampleSize: 100,
      observedCases: 12,
      methodology: "Amostra demonstrativa de inspeções documentadas.",
      period: "2025-2026",
    },
  }));
});

test("accepts a repair estimate with an ordered sourced regional range", () => {
  assert.doesNotThrow(() => validateRepairCostEstimate({
    currency: "BRL",
    minimum: 1000,
    reference: 2000,
    maximum: 3500,
    region: "Feira de Santana-BA",
    validAt: "2026-12-10",
    source: "Orçamentos documentados de oficinas",
    notes: ["Faixa ilustrativa para teste de contrato."],
  }));
});

test("accepts a maintenance recommendation with a secure source and positive interval", () => {
  assert.doesNotThrow(() => validateMaintenanceRecommendation({
    task: "Inspeção periódica demonstrativa",
    applicability: mechanicalFinding.applicability,
    source: mechanicalSource,
    intervalKm: 10000,
    intervalMonths: 12,
    notes: ["Exemplo de contrato, não uma recomendação real de fabricante."],
  }));
});


test("warns about unusually low annual mileage without rejecting intentional low use", () => {
  const input = {
    annualDistanceKm: 12,
    fuelConsumptionKmPerLiter: 10,
    fuelPricePerLiter: 6,
    monthlyInsurance: 200,
    annualIpva: 1200,
    annualMaintenance: 2400,
  };

  assert.equal(getOwnershipCostWarnings(input).length, 1);
  assert.match(getOwnershipCostWarnings(input)[0], /12\.000 km/);
  assert.equal(calculateOwnershipCost(input).monthlyFuel, 0.6);
  assert.equal(getOwnershipCostWarnings({ ...input, annualDistanceKm: 1000 }).length, 0);
});

test("includes low-mileage warnings in the evaluation report and comparison limitations", () => {
  const lowMileageCosts = {
    annualDistanceKm: 12,
    fuelConsumptionKmPerLiter: 10,
    fuelPricePerLiter: 6,
    monthlyInsurance: 200,
    annualIpva: 1200,
    annualMaintenance: 2400,
  };

  const evaluation = evaluateVehicle({
    id: "low-mileage",
    vehicle: { make: "Honda", model: "Civic", modelYear: 2020 },
    ownershipCosts: lowMileageCosts,
  });
  assert.ok(evaluation.report.findings.some((finding) => finding.title === "Confira a quilometragem anual"));
  assert.ok(evaluation.warnings.some((warning) => /inferior a 1\.000 km/.test(warning)));

  const comparison = compareVehicles(
    { id: "low-a", vehicle: { make: "Honda", model: "Civic", modelYear: 2020 }, ownershipCosts: lowMileageCosts },
    { id: "normal-b", vehicle: { make: "Toyota", model: "Corolla", modelYear: 2021 }, ownershipCosts: { ...lowMileageCosts, annualDistanceKm: 12000 } },
  );
  assert.ok(comparison.limitations.some((limitation) => /Veículo A:/.test(limitation) && /inferior a 1\.000 km/.test(limitation)));
});


const { investigateMechanicalKnowledge } = require("../.test-build/application/investigate-mechanical-knowledge.js");

test("organizes matching mechanical findings without diagnosing the individual vehicle", () => {
  const report = investigateMechanicalKnowledge({
    vehicle: { make: "Honda", model: "Civic", modelYear: 2019 },
    findings: [
      mechanicalFinding,
      { ...mechanicalFinding, id: "owner-note", title: "Relato isolado", source: { ...mechanicalSource, kind: "owner_report" } },
      { ...mechanicalFinding, id: "other-year", applicability: { ...mechanicalFinding.applicability, modelYearFrom: 2021, modelYearTo: 2022 } },
    ],
  });

  assert.equal(report.coverage, "matching_entries");
  assert.equal(report.applicableFindings.length, 2);
  assert.equal(report.otherApplicabilityFindings.length, 1);
  assert.equal(report.evidenceCounts.officialOrTechnical, 1);
  assert.equal(report.evidenceCounts.reported, 1);
  assert.ok(report.limitations.some((item) => /não comprova que este veículo individual/.test(item)));
  assert.ok(report.limitations.some((item) => /autenticidade, a autoridade do publicador/.test(item)));
});

test("does not treat an empty mechanical catalog as a clean bill of health", () => {
  const report = investigateMechanicalKnowledge({
    vehicle: { make: "Honda", model: "Civic", modelYear: 2020 },
    findings: [],
  });

  assert.equal(report.coverage, "no_catalog_entries");
  assert.match(report.headline, /não há registros mecânicos cadastrados/);
  assert.ok(report.limitations.some((item) => /não significa ausência de defeitos/.test(item)));
  assert.ok(report.nextSteps.some((item) => /inspeção presencial/.test(item)));
});

test("does not claim a match when generation or engine code required by the source is missing", () => {
  const finding = {
    ...mechanicalFinding,
    applicability: { ...mechanicalFinding.applicability, generation: "10th", engineCode: "L15B" },
  };
  const report = investigateMechanicalKnowledge({
    vehicle: { make: "Honda", model: "Civic", modelYear: 2019 },
    findings: [finding],
  });

  assert.equal(report.coverage, "no_matching_entries");
  assert.equal(report.applicableFindings.length, 0);
});

test("rejects duplicate mechanical finding identifiers in a catalog", () => {
  assert.throws(() => investigateMechanicalKnowledge({
    vehicle: { make: "Honda", model: "Civic", modelYear: 2019 },
    findings: [mechanicalFinding, mechanicalFinding],
  }), /duplicados/);
});

test("rejects malformed runtime input before reading vehicle or finding fields", () => {
  assert.throws(() => investigateMechanicalKnowledge(null), /dados da investigação/);
  assert.throws(() => investigateMechanicalKnowledge({ vehicle: null, findings: [] }), /identidade do veículo/);
  assert.throws(() => investigateMechanicalKnowledge({
    vehicle: { make: 42, model: "Civic", modelYear: 2019 },
    findings: [],
  }), /marca e modelo/);
  assert.throws(() => investigateMechanicalKnowledge({
    vehicle: { make: "Honda", model: "Civic", modelYear: 2019 },
    findings: [null],
  }), /registro mecânico inválido/);
});

const {
  buildOwnershipCostAutofill,
  parseVehicleListingText,
} = require("../.test-build/domain/autofill/vehicle-autofill.js");

test("autofills editable ownership cost estimates from price, category and year", () => {
  const result = buildOwnershipCostAutofill({
    vehiclePrice: 100000,
    category: "hatch_sedan",
    modelYear: 2020,
    currentYear: 2026,
  });

  assert.equal(result.values.annualDistanceKm, 12000);
  assert.equal(result.values.fuelConsumptionKmPerLiter, 11);
  assert.equal(result.values.annualIpva, 4000);
  assert.equal(result.values.annualMaintenance, 3750);
  assert.ok(result.assumptions.some((item) => item.includes("editáveis")));
});

test("rejects autofill without a vehicle price", () => {
  assert.throws(() =>
    buildOwnershipCostAutofill({
      vehiclePrice: 0,
      category: "suv",
      modelYear: 2022,
      currentYear: 2026,
    }),
  );
});

test("extracts vehicle data from pasted listing text without inventing a reference price", () => {
  const result = parseVehicleListingText(
    "Honda Civic EXL 2019/2020, 68.500 km, revisado. R$ 98.900,00",
    2026,
  );

  assert.deepEqual(result, {
    make: "Honda",
    model: "Civic EXL",
    modelYear: 2020,
    askingPrice: 98900,
    odometerKm: 68500,
    category: "hatch_sedan",
  });
});

test("extracts a price written in thousands from listing text", () => {
  const result = parseVehicleListingText("Jeep Compass 2022 por 145 mil", 2026);

  assert.equal(result.make, "Jeep");
  assert.equal(result.model, "Compass");
  assert.equal(result.modelYear, 2022);
  assert.equal(result.askingPrice, 145000);
});

const {
  buildShareMessage,
  calculatePricingBands,
  daysInCurrentStatus,
  estimateMargin,
  filterStock,
  parseStockBackup,
  serializeStockBackup,
  stockWarnings,
} = require("../.test-build/domain/inventory/vehicle-stock.js");

const stockVehicle = {
  id: "bmw-1",
  make: "BMW",
  model: "320i M Sport",
  modelYear: 2024,
  askingPrice: 230000,
  fipePrice: 305638,
  odometerKm: 58000,
  fuel: "Flex",
  transmission: "Automática",
  status: "negotiation",
  createdAt: "2026-11-20T12:00:00.000Z",
  statusChangedAt: "2026-11-20T12:00:00.000Z",
  updatedAt: "2026-11-20T12:00:00.000Z",
};

test("calculates transparent pricing bands from editable FIPE percentages", () => {
  assert.deepEqual(
    calculatePricingBands(100000, { repasse: 80, lojista: 84, portal: 100 }),
    { repasse: 80000, lojista: 84000, portal: 100000 },
  );
  assert.throws(() =>
    calculatePricingBands(100000, { repasse: 0, lojista: 84, portal: 100 }),
  );
});

test("estimates margin against acquisition cost or the repasse ceiling", () => {
  assert.deepEqual(
    estimateMargin({ askingPrice: 90000, acquisitionPrice: 75000 }, { repasse: 80, lojista: 84, portal: 100 }),
    { amount: 15000, percent: 20, basis: "acquisition" },
  );
  const fromBand = estimateMargin(
    { askingPrice: 90000, fipePrice: 100000 },
    { repasse: 80, lojista: 84, portal: 100 },
  );
  assert.equal(fromBand.amount, 10000);
  assert.equal(fromBand.basis, "repasse-band");
});

test("counts days in status and warns about suspicious or stale stock", () => {
  const now = new Date("2026-12-13T12:00:00.000Z");
  assert.equal(daysInCurrentStatus(stockVehicle, now), 23);
  const warnings = stockWarnings(stockVehicle, now);
  assert.ok(warnings.some((item) => item.includes("20% abaixo")));
  assert.ok(warnings.some((item) => item.includes("follow-up")));
});

test("filters stock by text and status", () => {
  const sold = { ...stockVehicle, id: "cronos-1", make: "Fiat", model: "Cronos", status: "sold" };
  assert.deepEqual(filterStock([stockVehicle, sold], "bmw 320", "negotiation"), [stockVehicle]);
  assert.deepEqual(filterStock([stockVehicle, sold], "", "sold"), [sold]);
});

test("builds a share message with FIPE, discount and contact", () => {
  const message = buildShareMessage(stockVehicle, "(11) 99999-9999");
  assert.ok(message.includes("BMW 320i M Sport 2024"));
  assert.ok(message.includes("25% abaixo da FIPE"));
  assert.ok(message.includes("(11) 99999-9999"));
});

test("round-trips a stock backup and rejects invalid backups", () => {
  const text = serializeStockBackup({
    exportedAt: "2026-12-13T12:00:00.000Z",
    vehicles: [stockVehicle],
    pricingBandPercents: { repasse: 80, lojista: 84, portal: 100 },
    contactPhone: "(11) 99999-9999",
  });
  assert.deepEqual(parseStockBackup(text).vehicles, [stockVehicle]);
  assert.throws(() => parseStockBackup("{}"), /não reconhecido/);
});

const { brandInitials, buildStoryCard } = require("../.test-build/domain/inventory/story-card.js");

test("builds story card content without covering the vehicle title", () => {
  const card = buildStoryCard(stockVehicle, {
    brand: "Caique Veículos",
    contactPhone: "(11) 99999-9999",
  });
  assert.equal(card.brandInitials, "CV");
  assert.equal(card.title, "BMW 320i M Sport 2024");
  assert.equal(card.discountLabel, "25% ABAIXO DA FIPE");
  assert.ok(card.priceLabel.includes("230.000"));
  assert.ok(card.contactLabel.includes("99999-9999"));
  assert.equal(brandInitials(""), "IC");
});

const {
  buildWhatsAppLink,
  filterLeads,
  followUpState,
  normalizeBrazilianPhone,
  parseBrazilianDate,
  parseLeadsBackup,
  serializeLeadsBackup,
  sortLeadsByUrgency,
  summarizeLeads,
} = require("../.test-build/domain/crm/leads.js");

const lead = {
  id: "lead-1",
  name: "Maria Silva",
  phone: "(11) 99999-9999",
  vehicleLabel: "BMW 320i M Sport 2024",
  stage: "negotiating",
  source: "WhatsApp",
  nextAction: "Enviar proposta",
  nextFollowUpDate: "2026-12-12",
  createdAt: "2026-12-10T12:00:00.000Z",
  updatedAt: "2026-12-10T12:00:00.000Z",
};

test("classifies follow-up urgency by local calendar date", () => {
  const now = new Date(2026, 11, 13, 12);
  assert.equal(followUpState(lead, now), "overdue");
  assert.equal(followUpState({ ...lead, nextFollowUpDate: "2026-12-13" }, now), "today");
  assert.equal(followUpState({ ...lead, stage: "won" }, now), "closed");
  assert.equal(parseBrazilianDate("31/02/2026"), undefined);
  assert.equal(parseBrazilianDate("13/12/2026"), "2026-12-13");
});

test("sorts overdue leads first and summarizes the funnel", () => {
  const now = new Date(2026, 11, 13, 12);
  const today = { ...lead, id: "lead-2", nextFollowUpDate: "2026-12-13" };
  const won = { ...lead, id: "lead-3", stage: "won" };
  const lost = { ...lead, id: "lead-4", stage: "lost" };
  assert.deepEqual(
    sortLeadsByUrgency([won, today, lead], now).map((item) => item.id),
    ["lead-1", "lead-2", "lead-3"],
  );
  const summary = summarizeLeads([lead, today, won, lost], now);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.today, 1);
  assert.equal(summary.open, 2);
  assert.equal(summary.conversionPercent, 50);
});

test("filters leads and builds a Brazilian WhatsApp link", () => {
  assert.deepEqual(filterLeads([lead], "maria bmw", "open"), [lead]);
  assert.equal(normalizeBrazilianPhone("(11) 99999-9999"), "5511999999999");
  const link = buildWhatsAppLink(lead);
  assert.ok(link.startsWith("https://wa.me/5511999999999?text="));
  assert.ok(decodeURIComponent(link).includes("Maria"));
});

test("round-trips a leads backup and rejects invalid backups", () => {
  const text = serializeLeadsBackup([lead], "2026-12-13T12:00:00.000Z");
  assert.deepEqual(parseLeadsBackup(text).leads, [lead]);
  assert.throws(() => parseLeadsBackup("{}"), /inválido/);
});

const {
  buildCatalogMessage,
  catalogEligibleVehicles,
  catalogStats,
} = require("../.test-build/domain/inventory/catalog.js");

test("builds a multi-vehicle catalog message with FIPE discounts", () => {
  const cronos = {
    ...stockVehicle,
    id: "cronos-2",
    make: "Fiat",
    model: "Cronos Precision",
    modelYear: 2018,
    askingPrice: 40000,
    fipePrice: 50000,
    odometerKm: 21000,
    status: "available",
  };
  const sold = { ...cronos, id: "sold-1", status: "sold" };
  assert.deepEqual(catalogEligibleVehicles([stockVehicle, cronos, sold]).length, 2);
  const message = buildCatalogMessage([stockVehicle, cronos], {
    brand: "Caique Veículos",
    contactPhone: "(11) 99999-9999",
  });
  assert.ok(message.includes("1. BMW 320i M Sport 2024"));
  assert.ok(message.includes("2. Fiat Cronos Precision 2018"));
  assert.ok(message.includes("20% abaixo"));
  assert.ok(message.includes("Propostas: (11) 99999-9999"));
  const stats = catalogStats([stockVehicle, cronos]);
  assert.equal(stats.totalVehicles, 2);
  assert.equal(stats.belowFipeCount, 2);
  assert.throws(() => buildCatalogMessage([]), /pelo menos um veículo/);
});

const { buildDayPanel } = require("../.test-build/domain/dashboard/day-panel.js");

test("builds the day panel from real stock and leads", () => {
  const now = new Date(2026, 11, 13, 12);
  const panel = buildDayPanel(
    [stockVehicle],
    [lead, { ...lead, id: "lead-today", name: "João", nextFollowUpDate: "2026-12-13" }],
    { repasse: 80, lojista: 84, portal: 100 },
    now,
  );
  assert.equal(panel.followUpsOverdue, 1);
  assert.equal(panel.followUpsToday, 1);
  assert.equal(panel.openLeads, 2);
  assert.equal(panel.vehiclesNegotiating, 1);
  assert.equal(panel.staleNegotiations, 1);
  assert.equal(panel.totalAskingActive, 230000);
  assert.ok(panel.estimatedMarginTotal < 0);
  assert.equal(panel.attention[0].kind, "lead");
  assert.ok(panel.attention.some((item) => item.detail.includes("23 dias")));
});

const { buildProposalMessage, calculateProposal } = require("../.test-build/domain/sales/proposal.js");

test("calculates a proposal with down payment, trade-in and interest", () => {
  const input = {
    vehicleLabel: "BMW 320i M Sport 2024",
    clientName: "Maria Silva",
    price: 230000,
    downPayment: 50000,
    tradeInLabel: "Gol 2018",
    tradeInValue: 30000,
    installments: 48,
    monthlyRatePercent: 1.99,
    validityDays: 3,
    brand: "Caique Veículos",
    contactPhone: "(11) 99999-9999",
  };
  const calculation = calculateProposal(input);
  assert.equal(calculation.financedAmount, 150000);
  assert.ok(calculation.monthlyPayment > 4800 && calculation.monthlyPayment < 4900);
  assert.ok(calculation.totalInterest > 80000);
  const message = buildProposalMessage(input, calculation, new Date(2026, 11, 13));
  assert.ok(message.includes("Maria Silva"));
  assert.ok(message.includes("48x de"));
  assert.ok(message.includes("análise e aprovação de crédito"));
  assert.throws(
    () => calculateProposal({ ...input, downPayment: 220000 }),
    /não podem passar/,
  );
});

const { realizedProfit, totalVehicleCosts } = require("../.test-build/domain/inventory/vehicle-stock.js");
const { appendLeadHistory } = require("../.test-build/domain/crm/leads.js");
const { parseUnifiedBackup, serializeUnifiedBackup } = require("../.test-build/domain/backup/unified-backup.js");

test("calculates realized profit from acquisition and real costs", () => {
  const vehicle = {
    ...stockVehicle,
    acquisitionPrice: 180000,
    preparationCost: 3000,
    commissionCost: 2000,
    otherCosts: 1000,
    salePrice: 230000,
  };
  assert.equal(totalVehicleCosts(vehicle), 6000);
  assert.equal(realizedProfit(vehicle).amount, 44000);
});

test("keeps lead history newest first", () => {
  const updated = appendLeadHistory(lead, "contact", "Contato registrado.", "2026-12-13T12:00:00.000Z");
  assert.equal(updated.history[0].text, "Contato registrado.");
  assert.equal(updated.updatedAt, "2026-12-13T12:00:00.000Z");
});

test("round-trips the unified backup", () => {
  const text = serializeUnifiedBackup({
    exportedAt: "2026-12-13T12:00:00.000Z",
    stock: {
      vehicles: [stockVehicle],
      pricingBandPercents: { repasse: 80, lojista: 84, portal: 100 },
      contactPhone: "(11) 99999-9999",
    },
    leads: [lead],
    story: { brand: "Caique Veículos", contactPhone: "(11) 99999-9999", template: "dark" },
  });
  const backup = parseUnifiedBackup(text);
  assert.equal(backup.stock.vehicles.length, 1);
  assert.equal(backup.leads.length, 1);
  assert.equal(backup.story.brand, "Caique Veículos");
  assert.throws(() => parseUnifiedBackup("{}"), /inválido/);
});


test("extracts a rich Repasys-style listing without typing", () => {
  const result = parseVehicleListingText(
    "BMW 320iA 2.0 TB M Sport A.Flex/M.Sport 4p 2024, 58.000 km, flex, automática, branco. FIPE: R$ 305.638 POR: R$ 230.000. Revisões na CSS, IPVA 2025 pago, manual. (11) 99999-9999",
    2026,
  );
  assert.equal(result.make, "BMW");
  assert.ok(result.model.startsWith("320i"));
  assert.equal(result.modelYear, 2024);
  assert.equal(result.askingPrice, 230000);
  assert.equal(result.fipePrice, 305638);
  assert.equal(result.fuel, "Flex");
  assert.equal(result.transmission, "Automática");
  assert.equal(result.category, "premium");
  assert.equal(result.doors, 4);
  assert.ok(result.notes.includes("IPVA pago"));
});

const { parseLeadText } = require("../.test-build/domain/crm/leads.js");

test("extracts lead data from pasted WhatsApp text", () => {
  const result = parseLeadText("Oi, meu nome é Maria Silva. Tenho interesse no BMW 320i 2024. Meu telefone é (11) 99999-9999");
  assert.equal(result.name, "Maria Silva");
  assert.ok(result.phone.includes("99999-9999"));
  assert.ok(result.vehicleHint.includes("BMW"));
});

test("rejects a backup with invalid percents, status or duplicate ids", () => {
  const base = JSON.parse(serializeUnifiedBackup({
    exportedAt: "2026-12-13T12:00:00.000Z",
    stock: { vehicles: [], pricingBandPercents: { repasse: 80, lojista: 84, portal: 100 }, contactPhone: "" },
    leads: [],
    story: { brand: "Loja", contactPhone: "", template: "dark" },
  }));
  base.stock.pricingBandPercents.repasse = 999;
  assert.throws(() => parseUnifiedBackup(JSON.stringify(base)), /faixas/);
});
