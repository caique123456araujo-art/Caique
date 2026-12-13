import { useCallback, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { buildDayPanel, type DayPanel } from "../src/domain/dashboard/day-panel";
import { parseVehicleListingText } from "../src/domain/autofill/vehicle-autofill";
import { FeedbackToast } from "../src/components/ui";
import type { Lead } from "../src/domain/crm/leads";
import {
  DEFAULT_PRICING_BAND_PERCENTS,
  type PricingBandPercents,
  type StockVehicle,
} from "../src/domain/inventory/vehicle-stock";

const C = {
  bg: "#EEF3F9",
  panel: "#FFFFFF",
  panel2: "#F4F8FC",
  line: "#DCE6F1",
  text: "#0B1B2E",
  muted: "#5D7288",
  accent: "#0B63E5",
  accentDark: "#EAF3FF",
  blue: "#0B63E5",
};

const modules = [
  { icon: "car-outline" as const, title: "Estoque e repasse", desc: "Veículos, fotos, custos e negociação", tag: "OPERAÇÃO", route: "/stock" as const },
  { icon: "people-outline" as const, title: "Leads e follow-up", desc: "Quem chamar hoje, sem esfriar negociação", tag: "CRM", route: "/leads" as const },
  { icon: "albums-outline" as const, title: "Catálogo", desc: "Vários carros em uma mensagem", tag: "DIVULGAÇÃO", route: "/catalog" as const },
  { icon: "document-text-outline" as const, title: "Proposta", desc: "Entrada, troca e parcelas", tag: "VENDA", route: "/proposal" as const },
  { icon: "pricetag-outline" as const, title: "Avaliar veículo", desc: "Preço e custo com dados informados", tag: "AVALIAÇÃO", route: "/evaluate" as const },
  { icon: "git-compare-outline" as const, title: "Comparar veículos", desc: "Veja onde cada opção ganha ou perde", tag: "DECISÃO", route: "/compare" as const },
  { icon: "shield-checkmark-outline" as const, title: "Backup único", desc: "Estoque, leads e configurações em um arquivo", tag: "SEGURANÇA", route: "/backup" as const },
  { icon: "image-outline" as const, title: "Gerar Story", desc: "Arte vertical com foto, FIPE e preço", tag: "DIVULGAÇÃO", route: "/story" as const },
  { icon: "settings-outline" as const, title: "Ajustes da operação", desc: "Marca, contato, logo e faixas em um só lugar", tag: "CONFIGURAÇÃO", route: "/settings" as const },
];

function money(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

function SectionTitle({ eyebrow, title, action }: { eyebrow: string; title: string; action?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <View>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.sectionHeading}>{title}</Text>
      </View>
      {action ? <Text style={styles.sectionAction}>{action}</Text> : null}
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState<DayPanel | undefined>();
  const normalized = useMemo(() => query.trim().toUpperCase(), [query]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        AsyncStorage.getItem("investigacar.stock.v1"),
        AsyncStorage.getItem("investigacar.leads.v1"),
      ])
        .then(([stockRaw, leadsRaw]) => {
          if (!active) return;
          const stock = stockRaw
            ? (JSON.parse(stockRaw) as { vehicles?: StockVehicle[]; pricingBandPercents?: PricingBandPercents })
            : {};
          const leads = leadsRaw
            ? ((JSON.parse(leadsRaw) as { leads?: Lead[] }).leads ?? [])
            : [];
          setPanel(
            buildDayPanel(
              stock.vehicles ?? [],
              leads,
              (() => { const p = stock.pricingBandPercents; const ok = p && [p.repasse,p.lojista,p.portal].every(v=>Number.isFinite(v)&&v>=1&&v<=200); return ok ? p : DEFAULT_PRICING_BAND_PERCENTS; })(),
            ),
          );
        })
        .catch(() => {
          if (active) setPanel(undefined);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  function startSearch() {
    if (!query.trim()) {
      setNotice("Cole um anúncio ou digite marca e modelo para começar.");
      return;
    }
    const parsed = parseVehicleListingText(query);
    router.push({
      pathname: "/evaluate",
      params: {
        query: query.trim(),
        ...(parsed.make ? { make: parsed.make } : {}),
        ...(parsed.model ? { model: parsed.model } : {}),
        ...(parsed.modelYear ? { modelYear: String(parsed.modelYear) } : {}),
        ...(parsed.askingPrice ? { askingPrice: String(parsed.askingPrice) } : {}),
        ...(parsed.fipePrice ? { referencePrice: String(parsed.fipePrice) } : {}),
        ...(parsed.category ? { category: parsed.category } : {}),
      },
    });
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.topbar}>
          <View style={styles.brand}>
            <View style={styles.brandMark}><Ionicons name="aperture" size={21} color={C.bg} /></View>
            <View>
              <Text style={styles.brandName}>INVESTIGA<Text style={{ color: C.accent }}>CAR</Text></Text>
              <Text style={styles.brandSub}>REPASSE, VENDA E FOLLOW-UP</Text>
            </View>
          </View>
          <Pressable style={styles.avatar} accessibilityRole="button" accessibilityLabel="Abrir ajustes da operação" onPress={() => router.push("/settings")}>
            <Ionicons name="person-outline" size={18} color={C.text} />
          </Pressable>
        </View>

        <LinearGradient colors={["#0B63E5", "#073B8F", "#062A66"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroGlow} />
          <View style={styles.pill}><View style={styles.liveDot} /><Text style={styles.pillText}>OPERAÇÃO DE REPASSE E VENDA</Text></View>
          <Text style={styles.heroTitle}>Sua operação,{ "\n" }<Text style={styles.heroAccent}>sob controle.</Text></Text>
          <Text style={styles.heroCopy}>Estoque, precificação, leads, catálogo, Story e proposta em um só lugar, com dados salvos no seu aparelho.</Text>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={20} color={C.muted} />
            <TextInput
              value={query}
              onChangeText={(value) => { setQuery(value); setNotice(""); }}
              placeholder="Cole um anúncio ou digite marca e modelo"
              placeholderTextColor="#71839A"
              autoCapitalize="sentences"
              returnKeyType="search"
              onSubmitEditing={startSearch}
              style={styles.searchInput}
              accessibilityLabel="Marca ou modelo do veículo"
            />
            <Pressable onPress={startSearch} style={styles.searchButton} accessibilityRole="button">
              <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
          {notice ? <Text style={styles.notice}>{notice}</Text> : <Text style={styles.helper}>Cole o anúncio inteiro: marca, modelo, ano, preço e FIPE citada são preenchidos sozinhos.</Text>}
          <View style={styles.heroFoot}>
            <View style={styles.heroStat}><Ionicons name="shield-checkmark-outline" size={15} color={C.accent} /><Text style={styles.heroStatText}>Fontes identificadas</Text></View>
            <View style={styles.heroStat}><Ionicons name="sparkles-outline" size={15} color={C.accent} /><Text style={styles.heroStatText}>Análise inteligente</Text></View>
          </View>
        </LinearGradient>

        <View style={styles.quickRow}>
          <Pressable accessibilityRole="button" style={[styles.quick, styles.quickPrimary]} onPress={() => router.push("/stock")}><Text style={styles.quickTextPrimary}>+ Novo veículo</Text></Pressable>
          <Pressable accessibilityRole="button" style={styles.quick} onPress={() => router.push("/leads")}><Text style={styles.quickText}>+ Novo lead</Text></Pressable>
          <Pressable accessibilityRole="button" style={styles.quick} onPress={() => router.push("/catalog")}><Text style={styles.quickText}>Catálogo</Text></Pressable>
        </View>

        <SectionTitle eyebrow="PAINEL DO DIA" title="Sua operação agora" />
        <View style={styles.panel}>
          {panel ? (
            <>
              <View style={styles.panelGrid}>
                <Pressable style={styles.panelCard} onPress={() => router.push("/leads")}>
                  <Text style={[styles.panelNumber, panel.followUpsOverdue > 0 && styles.panelAlert]}>{panel.followUpsOverdue}</Text>
                  <Text style={styles.panelLabel}>Follow-ups vencidos</Text>
                </Pressable>
                <Pressable style={styles.panelCard} onPress={() => router.push("/leads")}>
                  <Text style={styles.panelNumber}>{panel.followUpsToday}</Text>
                  <Text style={styles.panelLabel}>Follow-ups hoje</Text>
                </Pressable>
                <Pressable style={styles.panelCard} onPress={() => router.push("/stock")}>
                  <Text style={styles.panelNumber}>{panel.vehiclesAvailable + panel.vehiclesNegotiating + panel.vehiclesReserved}</Text>
                  <Text style={styles.panelLabel}>Veículos ativos</Text>
                </Pressable>
                <Pressable style={styles.panelCard} onPress={() => router.push("/stock")}>
                  <Text style={[styles.panelNumber, panel.staleNegotiations > 0 && styles.panelAlert]}>{panel.staleNegotiations}</Text>
                  <Text style={styles.panelLabel}>Negociações paradas</Text>
                </Pressable>
              </View>
              <Text style={styles.panelSummary}>
                Estoque ativo: {money(panel.totalAskingActive)} • Margem estimada: {money(panel.estimatedMarginTotal)}
                {panel.averageDiscountPercent !== undefined ? ` • Desconto médio vs FIPE: ${panel.averageDiscountPercent.toFixed(1)}%` : ""}
              </Text>
              <Text style={styles.panelSummary}>
                {panel.openLeads} lead(s) aberto(s) • {panel.vehiclesAvailable} disponível(is) • {panel.vehiclesNegotiating} em negociação • {panel.vehiclesSold} vendido(s)
              </Text>
              {panel.attention.length > 0 ? (
                panel.attention.map((item) => (
                  <Pressable
                    key={item.id}
                    style={styles.attention}
                    onPress={() => router.push(item.kind === "lead" ? "/leads" : "/stock")}
                  >
                    <Ionicons name={item.kind === "lead" ? "people-outline" : "car-outline"} size={18} color={C.accent} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.attentionTitle}>{item.title}</Text>
                      <Text style={styles.attentionDetail}>{item.detail}</Text>
                    </View>
                    <Ionicons name="arrow-forward" size={16} color={C.muted} />
                  </Pressable>
                ))
              ) : (
                <Text style={styles.panelSummary}>Nada urgente por aqui. Cadastre veículos e leads para o painel ganhar vida.</Text>
              )}
            </>
          ) : (
            <Text style={styles.panelSummary}>Carregando sua operação...</Text>
          )}
        </View>

        <SectionTitle eyebrow="FERRAMENTAS" title="Tudo sobre o veículo" />
        <View style={styles.grid}>
          {modules.map((item) => (
            <Pressable key={item.title} onPress={() => router.push(item.route)} style={({ pressed }) => [styles.module, pressed && styles.pressed]}>
              <View style={styles.moduleTop}>
                <View style={styles.moduleIcon}><Ionicons name={item.icon} size={21} color={C.accent} /></View>
                <Ionicons name="arrow-forward" size={16} color={C.muted} />
              </View>
              <Text style={styles.moduleTag}>{item.tag}</Text>
              <Text style={styles.moduleTitle}>{item.title}</Text>
              <Text style={styles.moduleDesc}>{item.desc}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.insight}>
          <View style={styles.insightIcon}><Ionicons name="bulb-outline" size={22} color={C.accent} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.insightEyebrow}>NOSSO COMPROMISSO</Text>
            <Text style={styles.insightTitle}>Informação, não promessa.</Text>
            <Text style={styles.insightCopy}>Toda análise deverá mostrar de onde veio a informação, quando foi consultada e o que ainda não foi possível verificar.</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerBrand}>INVESTIGACAR <Text style={{ color: C.accent }}>•</Text> V0.1</Text>
          <Text style={styles.footerText}>Projeto em desenvolvimento · Dados demonstrativos não utilizados como consulta real</Text>
        </View>
      </ScrollView>
      <FeedbackToast message={notice} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { width: "100%", maxWidth: 1120, alignSelf: "center", paddingHorizontal: 22, paddingTop: 12, paddingBottom: 120 },
  topbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 34 },
  brand: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandMark: { width: 39, height: 39, borderRadius: 13, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  brandName: { color: C.text, fontSize: 14, fontWeight: "900", letterSpacing: 1.1 },
  brandSub: { color: C.muted, fontSize: 8, letterSpacing: 1.05, marginTop: 3 },
  avatar: { height: 39, width: 39, borderRadius: 20, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  quickRow: { flexDirection: "row", gap: 10, marginBottom: 30 },
  quick: { flex: 1, minHeight: 50, borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.panel, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  quickPrimary: { backgroundColor: C.accent, borderColor: C.accent },
  quickText: { color: C.text, fontWeight: "900", textAlign: "center" },
  quickTextPrimary: { color: C.bg, fontWeight: "900", textAlign: "center" },
  hero: { backgroundColor: C.panel, borderColor: C.line, borderWidth: 1, borderRadius: 26, padding: 24, overflow: "hidden", marginBottom: 36, position: "relative" },
  heroGlow: { position: "absolute", width: 230, height: 230, borderRadius: 120, backgroundColor: "#1C3522", opacity: 0.48, right: -105, top: -115 },
  pill: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.38)", borderRadius: 30, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: "rgba(255,255,255,0.14)" },
  liveDot: { width: 6, height: 6, borderRadius: 4, backgroundColor: "#B9F45C" },
  pillText: { color: "#EAF4FF", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  heroTitle: { color: "#FFFFFF", fontSize: 43, lineHeight: 48, fontWeight: "800", letterSpacing: -1.7, marginTop: 25 },
  heroAccent: { color: "#B9F45C" },
  heroCopy: { color: "#DCEBFF", fontSize: 14, lineHeight: 22, maxWidth: 520, marginTop: 13, marginBottom: 23 },
  searchBox: { backgroundColor: "#F3F6F2", borderRadius: 999, minHeight: 58, padding: 7, paddingLeft: 15, flexDirection: "row", alignItems: "center", gap: 10 },
  searchInput: { flex: 1, color: "#14202B", fontSize: 13, minWidth: 0, ...(Platform.OS === "web" ? { outlineStyle: "none" as any } : {}) },
  searchButton: { width: 44, height: 44, borderRadius: 11, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  helper: { color: "#DCEBFF", fontSize: 10, marginTop: 10 },
  notice: { color: "#B9F45C", fontSize: 11, lineHeight: 17, marginTop: 10 },
  heroFoot: { flexDirection: "row", flexWrap: "wrap", gap: 18, marginTop: 24 },
  heroStat: { flexDirection: "row", alignItems: "center", gap: 7 },
  heroStatText: { color: "#C2CFDC", fontSize: 10, fontWeight: "600" },
  sectionTitle: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 15 },
  eyebrow: { color: C.accent, fontSize: 9, fontWeight: "800", letterSpacing: 1.7, marginBottom: 6 },
  sectionHeading: { color: C.text, fontSize: 23, fontWeight: "700", letterSpacing: -0.6 },
  sectionAction: { color: C.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 30 },
  module: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 26, padding: 16, minHeight: 158, flexGrow: 1, flexBasis: "30%" },
  pressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
  moduleTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  moduleIcon: { width: 39, height: 39, borderRadius: 999, backgroundColor: C.accentDark, alignItems: "center", justifyContent: "center" },
  moduleTag: { color: C.muted, fontSize: 8, fontWeight: "800", letterSpacing: 1.1, marginBottom: 5 },
  moduleTitle: { color: C.text, fontSize: 14, fontWeight: "700", marginBottom: 5 },
  moduleDesc: { color: C.muted, fontSize: 10, lineHeight: 15 },
  panel: { backgroundColor: C.panel, borderColor: C.line, borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 30 },
  panelGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  panelCard: { flexGrow: 1, flexBasis: "22%", minWidth: 120, backgroundColor: C.panel2, borderColor: C.line, borderWidth: 1, borderRadius: 20, padding: 14 },
  panelNumber: { color: C.text, fontSize: 28, fontWeight: "900" },
  panelAlert: { color: "#FF8A7A" },
  panelLabel: { color: C.muted, fontSize: 10, fontWeight: "700", marginTop: 4 },
  panelSummary: { color: "#C2CFDC", fontSize: 12, lineHeight: 18, marginTop: 12 },
  attention: { flexDirection: "row", alignItems: "center", gap: 11, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12, marginTop: 12 },
  attentionTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  attentionDetail: { color: C.muted, fontSize: 11, lineHeight: 16, marginTop: 2 },
  insight: { backgroundColor: "#111E1B", borderColor: "#2C4933", borderWidth: 1, borderRadius: 26, padding: 18, flexDirection: "row", gap: 13, marginBottom: 32 },
  insightIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#1D3323", alignItems: "center", justifyContent: "center" },
  insightEyebrow: { color: C.accent, fontSize: 8, fontWeight: "800", letterSpacing: 1.4, marginBottom: 5 },
  insightTitle: { color: C.text, fontSize: 16, fontWeight: "700", marginBottom: 5 },
  insightCopy: { color: "#A8B8AE", fontSize: 11, lineHeight: 17 },
  footer: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 17, alignItems: "center", gap: 6 },
  footerBrand: { color: "#5D7288", fontSize: 9, fontWeight: "800", letterSpacing: 1.2 },
  footerText: { color: "#66788D", fontSize: 9, textAlign: "center" },
});
