import { useCallback, useMemo, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import {
  KeyboardAvoidingView,
  type KeyboardTypeOptions,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { FeedbackToast } from "../src/components/ui";
import type { StockVehicle } from "../src/domain/inventory/vehicle-stock";
import { evaluateVehicle, type VehicleEvaluation } from "../src/application/evaluate-vehicle";
import type { OwnershipCostInput } from "../src/domain/ownership/cost-calculator";
import type { EvidenceStatus } from "../src/domain/vehicle/types";
import { parseBrazilianNumber } from "../src/domain/numbers/parse-brazilian-number";
import {
  buildOwnershipCostAutofill,
  parseVehicleListingText,
  type VehicleCategory,
} from "../src/domain/autofill/vehicle-autofill";

const C = {
  bg: "#080D16",
  panel: "#101927",
  panel2: "#142235",
  line: "#23344A",
  text: "#F4F7FB",
  muted: "#8FA1B7",
  accent: "#B8F36B",
  accentDark: "#1C2C18",
  warning: "#F6C66A",
};

function evidenceLabel(status: EvidenceStatus): string {
  const labels: Record<EvidenceStatus, string> = {
    verified: "Verificado",
    user_provided: "Informado por você",
    estimated: "Estimado",
    partial: "Parcial",
    unavailable: "Indisponível",
    not_consulted: "Não consultado",
    not_applicable: "Não aplicável",
  };
  return labels[status];
}

function money(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function inputValue(value: number): string {
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

const CATEGORIES: Array<{ value: VehicleCategory; label: string }> = [
  { value: "hatch_sedan", label: "Hatch / sedã" },
  { value: "suv", label: "SUV" },
  { value: "pickup", label: "Picape" },
  { value: "premium", label: "Premium" },
];

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  hint,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
  hint?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#71839A"
        keyboardType={keyboardType}
        autoCapitalize="sentences"
        style={styles.input}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

function Section({ title, description, children }: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {description ? <Text style={styles.sectionDescription}>{description}</Text> : null}
      {children}
    </View>
  );
}

export default function EvaluateScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ query?: string; make?: string; model?: string; modelYear?: string; askingPrice?: string; referencePrice?: string; category?: string }>();
  const [stockVehicles, setStockVehicles] = useState<StockVehicle[]>([]);
  const [make, setMake] = useState(params.make ?? "");
  const [model, setModel] = useState(params.model ?? (params.make ? "" : params.query ?? ""));
  const [modelYear, setModelYear] = useState(params.modelYear ?? "");
  const [askingPrice, setAskingPrice] = useState(params.askingPrice ?? "");
  const [referencePrice, setReferencePrice] = useState(params.referencePrice ?? "");
  const [annualDistanceKm, setAnnualDistanceKm] = useState("");
  const [fuelConsumption, setFuelConsumption] = useState("");
  const [fuelPrice, setFuelPrice] = useState("");
  const [monthlyInsurance, setMonthlyInsurance] = useState("");
  const [annualIpva, setAnnualIpva] = useState("");
  const [annualMaintenance, setAnnualMaintenance] = useState("");
  const [monthlyFinancing, setMonthlyFinancing] = useState("");
  const [monthlyParking, setMonthlyParking] = useState("");
  const [monthlyTolls, setMonthlyTolls] = useState("");
  const [annualLicensing, setAnnualLicensing] = useState("");
  const [annualDepreciation, setAnnualDepreciation] = useState("");
  const [listingText, setListingText] = useState("");
  const [category, setCategory] = useState<VehicleCategory>((["hatch_sedan","suv","pickup","premium"].includes(params.category ?? "") ? params.category : "hatch_sedan") as VehicleCategory);
  const [autofillNotice, setAutofillNotice] = useState("");
  const [result, setResult] = useState<VehicleEvaluation | null>(null);
  const [error, setError] = useState("");

  const hasAnyCostInput = useMemo(
    () => [
      annualDistanceKm,
      fuelConsumption,
      fuelPrice,
      monthlyInsurance,
      annualIpva,
      annualMaintenance,
      monthlyFinancing,
      monthlyParking,
      monthlyTolls,
      annualLicensing,
      annualDepreciation,
    ].some((value) => value.trim().length > 0),
    [
      annualDistanceKm,
      fuelConsumption,
      fuelPrice,
      monthlyInsurance,
      annualIpva,
      annualMaintenance,
      monthlyFinancing,
      monthlyParking,
      monthlyTolls,
      annualLicensing,
      annualDepreciation,
    ],
  );

  useFocusEffect(useCallback(() => {
    let active = true;
    AsyncStorage.getItem("investigacar.stock.v1")
      .then((raw) => { if (active && raw) setStockVehicles((JSON.parse(raw) as { vehicles?: StockVehicle[] }).vehicles ?? []); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []));

  function importFromStock(vehicle: StockVehicle) {
    setMake(vehicle.make); setModel(vehicle.model); setModelYear(String(vehicle.modelYear));
    setAskingPrice(inputValue(vehicle.askingPrice));
    if (vehicle.fipePrice) setReferencePrice(inputValue(vehicle.fipePrice));
    const parsed = parseVehicleListingText(`${vehicle.make} ${vehicle.model}`);
    if (parsed.category) setCategory(parsed.category);
    setAutofillNotice(`Importado do estoque: ${vehicle.make} ${vehicle.model}. Toque em preencher custos para estimar o resto.`);
    setError("");
  }

  async function pasteAndExtract() {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text.trim()) { setAutofillNotice("A área de transferência está vazia. Copie o anúncio e tente de novo."); return; }
      setListingText(text);
      applyListingText(text);
    } catch { setAutofillNotice("Não consegui acessar a área de transferência."); }
  }

  function applyListingText(textOverride?: string) {
    setError("");
    const parsed = parseVehicleListingText(textOverride ?? listingText);
    const filled: string[] = [];
    if (parsed.make) { setMake(parsed.make); filled.push("marca"); }
    if (parsed.model) { setModel(parsed.model); filled.push("modelo"); }
    if (parsed.modelYear) { setModelYear(String(parsed.modelYear)); filled.push("ano-modelo"); }
    if (parsed.askingPrice) { setAskingPrice(inputValue(parsed.askingPrice)); filled.push("preço anunciado"); }
    if (parsed.fipePrice) { setReferencePrice(inputValue(parsed.fipePrice)); filled.push("FIPE citada no anúncio"); }
    if (parsed.category) { setCategory(parsed.category); filled.push("categoria"); }

    if (!filled.length) {
      setAutofillNotice("Não encontrei marca, modelo, ano ou preço nesse texto. Confira se colou o anúncio completo.");
      return;
    }
    const odometer = parsed.odometerKm !== undefined
      ? ` Quilometragem do anúncio identificada: ${inputValue(parsed.odometerKm)} km. Ela não foi usada como quilometragem anual.`
      : "";
    setAutofillNotice(`Preenchido automaticamente: ${filled.join(", ")}.${odometer} Confira antes de calcular.`);
  }

  function applyCostAutofill() {
    setError("");
    try {
      const priceText = referencePrice.trim() || askingPrice.trim();
      if (!priceText) {
        throw new Error("Informe primeiro o preço anunciado ou o preço de referência para preencher os custos.");
      }
      if (!modelYear.trim()) {
        throw new Error("Informe primeiro o ano-modelo para preencher os custos.");
      }
      const autofill = buildOwnershipCostAutofill({
        vehiclePrice: parseBrazilianNumber(priceText),
        category,
        modelYear: parseBrazilianNumber(modelYear),
      });
      const fillIfEmpty = (
        current: string,
        setter: (value: string) => void,
        value: number,
      ) => {
        if (!current.trim()) setter(inputValue(value));
      };
      fillIfEmpty(annualDistanceKm, setAnnualDistanceKm, autofill.values.annualDistanceKm);
      fillIfEmpty(fuelConsumption, setFuelConsumption, autofill.values.fuelConsumptionKmPerLiter);
      fillIfEmpty(fuelPrice, setFuelPrice, autofill.values.fuelPricePerLiter);
      fillIfEmpty(monthlyInsurance, setMonthlyInsurance, autofill.values.monthlyInsurance);
      fillIfEmpty(annualIpva, setAnnualIpva, autofill.values.annualIpva);
      fillIfEmpty(annualMaintenance, setAnnualMaintenance, autofill.values.annualMaintenance);
      fillIfEmpty(annualLicensing, setAnnualLicensing, autofill.values.annualLicensing);
      fillIfEmpty(annualDepreciation, setAnnualDepreciation, autofill.values.annualDepreciation);
      setAutofillNotice(
        "Custos vazios preenchidos com estimativas editáveis. Nada que você já digitou foi alterado. " +
          autofill.assumptions.join(" "),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível preencher automaticamente.");
    }
  }

  function calculate() {
    setError("");
    setResult(null);
    try {
      const costFields = [
        annualDistanceKm,
        fuelConsumption,
        fuelPrice,
        monthlyInsurance,
        annualIpva,
        annualMaintenance,
      ];
      let ownershipCosts: OwnershipCostInput | undefined;

      if (hasAnyCostInput) {
        if (costFields.some((value) => !value.trim())) {
          throw new Error("Para calcular o custo mensal, preencha todos os campos da seção de custos. O financiamento é opcional.");
        }
        ownershipCosts = {
          annualDistanceKm: parseBrazilianNumber(annualDistanceKm),
          fuelConsumptionKmPerLiter: parseBrazilianNumber(fuelConsumption),
          fuelPricePerLiter: parseBrazilianNumber(fuelPrice),
          monthlyInsurance: parseBrazilianNumber(monthlyInsurance),
          annualIpva: parseBrazilianNumber(annualIpva),
          annualMaintenance: parseBrazilianNumber(annualMaintenance),
          ...(monthlyFinancing.trim() ? { monthlyFinancing: parseBrazilianNumber(monthlyFinancing) } : {}),
          ...(monthlyParking.trim() ? { monthlyParking: parseBrazilianNumber(monthlyParking) } : {}),
          ...(monthlyTolls.trim() ? { monthlyTolls: parseBrazilianNumber(monthlyTolls) } : {}),
          ...(annualLicensing.trim() ? { annualLicensing: parseBrazilianNumber(annualLicensing) } : {}),
          ...(annualDepreciation.trim() ? { annualDepreciation: parseBrazilianNumber(annualDepreciation) } : {}),
        };
      }

      const evaluation = evaluateVehicle({
        id: `local-${Date.now()}`,
        vehicle: {
          make,
          model,
          modelYear: parseBrazilianNumber(modelYear),
        },
        ...(askingPrice.trim() ? { askingPrice: parseBrazilianNumber(askingPrice) } : {}),
        ...(referencePrice.trim() ? { referencePrice: parseBrazilianNumber(referencePrice) } : {}),
        ...(ownershipCosts ? { ownershipCosts } : {}),
      });
      setResult(evaluation);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível calcular a avaliação.");
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>‹  Voltar</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>AVALIAÇÃO INTELIGENTE</Text>
          <Text style={styles.title}>Conheça os números antes de decidir.</Text>
          <Text style={styles.subtitle}>
            Informe os dados do veículo e compare o preço. Você também pode estimar o custo mensal de uso.
          </Text>
        </View>

        <Section
          title="Preenchimento automático"
          description="Cole o anúncio: marca, modelo, ano, preço, FIPE citada e categoria são preenchidos sozinhos. Depois um toque estima os custos vazios. Sem consulta externa e sem custo."
        >
          <TextInput
            value={listingText}
            onChangeText={setListingText}
            placeholder="Ex.: Honda Civic EXL 2019/2020, 68.500 km, R$ 98.900"
            placeholderTextColor="#71839A"
            multiline
            style={[styles.input, styles.listingInput]}
            accessibilityLabel="Texto do anúncio"
          />
          <Pressable accessibilityRole="button" onPress={pasteAndExtract} style={({ pressed }) => [styles.calculateButton, pressed && styles.pressed]}>
            <Text style={styles.calculateText}>COLAR ANÚNCIO E PREENCHER TUDO</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => applyListingText()} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
            <Text style={styles.secondaryButtonText}>EXTRAIR DO TEXTO ACIMA</Text>
          </Pressable>
          {stockVehicles.length ? (
            <>
              <Text style={styles.label}>Ou importe do seu estoque (sem digitar)</Text>
              <View style={styles.chipRow}>
                {stockVehicles.slice(0, 12).map((vehicle) => (
                  <Pressable accessibilityRole="button" key={vehicle.id} onPress={() => importFromStock(vehicle)} style={styles.chip}>
                    <Text style={styles.chipText}>{vehicle.make} {vehicle.model} {vehicle.modelYear}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
          <Text style={styles.label}>Categoria para estimar os custos</Text>
          <View style={styles.chipRow}>
            {CATEGORIES.map((item) => (
              <Pressable
                key={item.value}
                onPress={() => setCategory(item.value)}
                style={[styles.chip, category === item.value && styles.chipSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected: category === item.value }}
              >
                <Text style={[styles.chipText, category === item.value && styles.chipTextSelected]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={applyCostAutofill} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
            <Text style={styles.secondaryButtonText}>PREENCHER CUSTOS AUTOMATICAMENTE</Text>
          </Pressable>
          {autofillNotice ? <Text style={styles.autofillNotice}>{autofillNotice}</Text> : null}
        </Section>

        <Section title="1. Identificação do veículo">
          <Field label="Marca" value={make} onChangeText={setMake} placeholder="Ex.: Honda" />
          <Field label="Modelo e versão" value={model} onChangeText={setModel} placeholder="Ex.: Civic EXL" />
          <Field label="Ano-modelo" value={modelYear} onChangeText={setModelYear} placeholder="Ex.: 2020" keyboardType="number-pad" />
        </Section>

        <Section
          title="2. Comparação de preço"
          description="Informe os dois valores. O preço de referência deve ser obtido por você; ainda não consultamos a FIPE."
        >
          <Field label="Preço anunciado (R$)" value={askingPrice} onChangeText={setAskingPrice} placeholder="Ex.: 98.000" keyboardType="decimal-pad" />
          <Field label="Preço de referência (R$)" value={referencePrice} onChangeText={setReferencePrice} placeholder="Ex.: 100.000" keyboardType="decimal-pad" />
        </Section>

        <Section
          title="3. Custo mensal de propriedade"
          description="Opcional. Se começar esta seção, preencha todos os campos obrigatórios. O financiamento é opcional."
        >
          <Field
            label="Quilometragem por ano (km)"
            value={annualDistanceKm}
            onChangeText={setAnnualDistanceKm}
            placeholder="Ex.: 12.000"
            keyboardType="decimal-pad"
            hint="Informe o total anual em quilômetros. Ex.: 12.000 significa doze mil km por ano; não digite apenas 12."
          />
          <Field label="Consumo médio (km/l)" value={fuelConsumption} onChangeText={setFuelConsumption} placeholder="Ex.: 10,5" keyboardType="decimal-pad" />
          <Field label="Preço do combustível por litro (R$)" value={fuelPrice} onChangeText={setFuelPrice} placeholder="Ex.: 6,20" keyboardType="decimal-pad" />
          <Field label="Seguro mensal (R$)" value={monthlyInsurance} onChangeText={setMonthlyInsurance} placeholder="Ex.: 250" keyboardType="decimal-pad" />
          <Field label="IPVA anual (R$)" value={annualIpva} onChangeText={setAnnualIpva} placeholder="Ex.: 2.400" keyboardType="decimal-pad" />
          <Field label="Manutenção anual estimada (R$)" value={annualMaintenance} onChangeText={setAnnualMaintenance} placeholder="Ex.: 3.000" keyboardType="decimal-pad" />
          <Field label="Parcela mensal do financiamento (R$)" value={monthlyFinancing} onChangeText={setMonthlyFinancing} placeholder="Opcional" keyboardType="decimal-pad" />
          <Field label="Estacionamento mensal (R$)" value={monthlyParking} onChangeText={setMonthlyParking} placeholder="Opcional" keyboardType="decimal-pad" />
          <Field label="Pedágios mensais (R$)" value={monthlyTolls} onChangeText={setMonthlyTolls} placeholder="Opcional" keyboardType="decimal-pad" />
          <Field label="Licenciamento e taxas anuais (R$)" value={annualLicensing} onChangeText={setAnnualLicensing} placeholder="Opcional" keyboardType="decimal-pad" />
          <Field label="Depreciação anual estimada (R$)" value={annualDepreciation} onChangeText={setAnnualDepreciation} placeholder="Opcional" keyboardType="decimal-pad" hint="Estimativa informada por você; não é previsão garantida de revenda." />
        </Section>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable onPress={calculate} style={({ pressed }) => [styles.calculateButton, pressed && styles.pressed]}>
          <Text style={styles.calculateText}>CALCULAR AVALIAÇÃO</Text>
        </Pressable>

        {result ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultEyebrow}>RESULTADO DA AVALIAÇÃO</Text>
            <Text style={styles.resultTitle}>{result.vehicle.make} {result.vehicle.model} · {result.vehicle.modelYear}</Text>

            <View style={styles.reportCard}>
              <Text style={styles.reportEyebrow}>SÍNTESE PARA DECISÃO</Text>
              <Text style={styles.reportHeadline}>{result.report.headline}</Text>
              <Text style={styles.reportAssessment}>Preço: {result.report.priceAssessment}</Text>
              {result.report.findings.map((finding, index) => (
                <View key={index} style={styles.reportFinding}>
                  <Text style={styles.reportFindingTitle}>
                    {finding.level === "attention" ? "ATENÇÃO · " : "INFORMAÇÃO · "}{finding.title}
                  </Text>
                  <Text style={styles.reportFindingDetail}>{finding.detail}</Text>
                </View>
              ))}
              <Text style={styles.reportNextTitle}>PRÓXIMOS PASSOS ANTES DA COMPRA</Text>
              {result.report.nextSteps.map((step, index) => (
                <Text key={step} style={styles.reportNextStep}>{index + 1}. {step}</Text>
              ))}
              <Text style={styles.hint}>Cobertura insuficiente: este relatório organiza os dados informados, mas não substitui consultas oficiais, vistoria ou avaliação profissional.</Text>
            </View>

            {result.priceAnalysis ? (
              <View style={styles.resultBlock}>
                <Text style={styles.resultLabel}>Preço anunciado em relação à referência</Text>
                <Text style={styles.resultValue}>
                  {result.priceAnalysis.position === "below_reference"
                    ? "Abaixo da referência"
                    : result.priceAnalysis.position === "above_reference"
                      ? "Acima da referência"
                      : "Próximo da referência"}
                </Text>
                <Text style={styles.resultDetail}>
                  Diferença de {money(Math.abs(result.priceAnalysis.differenceAmount))} ({Math.abs(result.priceAnalysis.differencePercent).toLocaleString("pt-BR")}%)
                  {result.priceAnalysis.differenceAmount < 0 ? " abaixo" : result.priceAnalysis.differenceAmount > 0 ? " acima" : ""}
                </Text>
                <Text style={styles.hint}>Comparação matemática baseada nos valores informados, não em cotação de mercado.</Text>
              </View>
            ) : null}

            {result.ownershipCosts ? (
              <View style={styles.resultBlock}>
                <Text style={styles.resultLabel}>Desembolso mensal estimado</Text>
                <Text style={styles.monthlyValue}>{money(result.ownershipCosts.totalMonthly)} / mês</Text>
                <Text style={styles.resultDetail}>{money(result.ownershipCosts.totalAnnual)} / ano · inclui a parcela do financiamento, se informada.</Text>
                <Text style={[styles.resultLabel, { marginTop: 14 }]}>Custo econômico estimado</Text>
                <Text style={styles.resultValue}>{money(result.ownershipCosts.monthlyEconomicCost)} / mês</Text>
                <Text style={styles.resultDetail}>{money(result.ownershipCosts.annualEconomicCost)} / ano · inclui depreciação estimada e não soma a parcela do financiamento.</Text>
                <View style={styles.costRows}>
                  <Text style={styles.costRow}>Combustível  {money(result.ownershipCosts.monthlyFuel)}</Text>
                  <Text style={styles.costRow}>Seguro  {money(result.ownershipCosts.monthlyInsurance)}</Text>
                  <Text style={styles.costRow}>IPVA  {money(result.ownershipCosts.monthlyIpva)}</Text>
                  <Text style={styles.costRow}>Manutenção  {money(result.ownershipCosts.monthlyMaintenance)}</Text>
                  <Text style={styles.costRow}>Financiamento  {money(result.ownershipCosts.monthlyFinancing)}</Text>
                  <Text style={styles.costRow}>Estacionamento  {money(result.ownershipCosts.monthlyParking)}</Text>
                  <Text style={styles.costRow}>Pedágios  {money(result.ownershipCosts.monthlyTolls)}</Text>
                  <Text style={styles.costRow}>Licenciamento e taxas  {money(result.ownershipCosts.monthlyLicensing)}</Text>
                  <Text style={styles.costRow}>Depreciação estimada  {money(result.ownershipCosts.monthlyDepreciation)}</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.evidenceBox}>
              <Text style={styles.evidenceTitle}>PAINEL DE EVIDÊNCIAS</Text>
              {([
                ["Preço anunciado", result.dossier.askingPrice],
                ["Preço de referência", result.dossier.referencePrice],
                ["Preço de mercado", result.dossier.marketPrice],
                ["Histórico de leilão", result.dossier.auctionHistory],
                ["Histórico de sinistro", result.dossier.accidentHistory],
                ["Restrições", result.dossier.restrictions],
                ["Débitos", result.dossier.debts],
              ] as const).map(([label, item]) => (
                <View key={label} style={styles.evidenceRow}>
                  <Text style={styles.evidenceLabel}>{label}</Text>
                  <Text style={styles.evidenceStatus}>{evidenceLabel(item.status)}</Text>
                </View>
              ))}
              <Text style={styles.hint}>“Não consultado” significa que nenhuma fonte foi verificada. Não significa que o veículo esteja livre de ocorrências.</Text>
            </View>

            <View style={styles.warningBox}>
              <Text style={styles.warningTitle}>LIMITES DESTA ANÁLISE</Text>
              {result.warnings.map((warning) => (
                <Text key={warning} style={styles.warningText}>• {warning}</Text>
              ))}
              <Text style={styles.warningText}>• Valores de seguro, combustível, IPVA e manutenção dependem das informações que você forneceu.</Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.footer}>INVESTIGACAR · FERRAMENTA EM DESENVOLVIMENTO</Text>
      </ScrollView>
      </KeyboardAvoidingView>
      <FeedbackToast message={error || autofillNotice} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 120 },
  back: { alignSelf: "flex-start", paddingVertical: 10, paddingHorizontal: 4 },
  backText: { color: C.accent, fontSize: 14, fontWeight: "700" },
  header: { marginBottom: 22, marginTop: 8 },
  eyebrow: { color: C.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1.7, marginBottom: 8 },
  title: { color: C.text, fontSize: 30, lineHeight: 36, fontWeight: "800", letterSpacing: -0.8 },
  subtitle: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 10 },
  section: { backgroundColor: C.panel, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 17, marginBottom: 14 },
  sectionTitle: { color: C.text, fontSize: 17, fontWeight: "800", marginBottom: 5 },
  sectionDescription: { color: C.muted, fontSize: 11, lineHeight: 17, marginBottom: 12 },
  field: { marginTop: 12 },
  label: { color: "#C7D2DF", fontSize: 11, fontWeight: "700", marginBottom: 7 },
  input: { backgroundColor: "#0A1320", borderWidth: 1, borderColor: C.line, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: C.text, fontSize: 14 },
  hint: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 6 },
  listingInput: { minHeight: 76, textAlignVertical: "top", marginTop: 4 },
  secondaryButton: { borderWidth: 1, borderColor: C.accent, borderRadius: 11, paddingVertical: 12, alignItems: "center", marginTop: 12 },
  secondaryButtonText: { color: C.accent, fontSize: 11, fontWeight: "900", letterSpacing: 0.8, textAlign: "center" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 },
  chip: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipSelected: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.muted, fontSize: 11, fontWeight: "700" },
  chipTextSelected: { color: C.bg },
  autofillNotice: { color: C.warning, fontSize: 10, lineHeight: 16, marginTop: 12 },
  calculateButton: { backgroundColor: C.accent, borderRadius: 13, paddingVertical: 16, alignItems: "center", marginTop: 3, marginBottom: 18 },
  calculateText: { color: C.bg, fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  pressed: { opacity: 0.75 },
  error: { color: "#FF9C9C", fontSize: 12, lineHeight: 18, marginBottom: 12 },
  resultCard: { backgroundColor: C.panel2, borderWidth: 1, borderColor: "#405A43", borderRadius: 18, padding: 18, marginBottom: 22 },
  reportCard: { backgroundColor: "#0D1A20", borderWidth: 1, borderColor: "#496044", borderRadius: 14, padding: 14, marginBottom: 14 },
  reportEyebrow: { color: C.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1.2 },
  reportHeadline: { color: C.text, fontSize: 16, fontWeight: "800", lineHeight: 22, marginTop: 8 },
  reportAssessment: { color: C.accent, fontSize: 12, fontWeight: "800", marginTop: 7 },
  reportFinding: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10, marginTop: 10 },
  reportFindingTitle: { color: "#DCE7F1", fontSize: 10, fontWeight: "900" },
  reportFindingDetail: { color: C.muted, fontSize: 10, lineHeight: 16, marginTop: 4 },
  reportNextTitle: { color: C.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1, marginTop: 15, marginBottom: 6 },
  reportNextStep: { color: "#C7D2DF", fontSize: 10, lineHeight: 16, marginTop: 5 },
  resultEyebrow: { color: C.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1.4 },
  resultTitle: { color: C.text, fontSize: 19, fontWeight: "800", marginTop: 7, marginBottom: 15 },
  resultBlock: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 14, marginTop: 4, paddingBottom: 8 },
  resultLabel: { color: C.muted, fontSize: 11, fontWeight: "700" },
  resultValue: { color: C.accent, fontSize: 20, fontWeight: "800", marginTop: 5 },
  monthlyValue: { color: C.accent, fontSize: 25, fontWeight: "900", marginTop: 5 },
  resultDetail: { color: C.text, fontSize: 12, marginTop: 5 },
  costRows: { marginTop: 12, gap: 7 },
  costRow: { color: "#C7D2DF", fontSize: 11 },
  evidenceBox: { backgroundColor: "#0B1723", borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 13, marginTop: 12 },
  evidenceTitle: { color: C.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1.1, marginBottom: 9 },
  evidenceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: "#1B2A3B" },
  evidenceLabel: { color: "#C7D2DF", fontSize: 11 },
  evidenceStatus: { color: C.warning, fontSize: 10, fontWeight: "800" },
  warningBox: { backgroundColor: "#282316", borderColor: "#62502B", borderWidth: 1, borderRadius: 12, padding: 13, marginTop: 12 },
  warningTitle: { color: C.warning, fontSize: 9, fontWeight: "900", letterSpacing: 1.1, marginBottom: 7 },
  warningText: { color: "#D6C9A7", fontSize: 10, lineHeight: 16, marginTop: 3 },
  footer: { color: "#66788D", fontSize: 9, fontWeight: "700", letterSpacing: 1, textAlign: "center", marginTop: 14 },
});
