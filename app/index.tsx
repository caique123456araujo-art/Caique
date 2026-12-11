import { useMemo, useState } from "react";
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
import { useRouter } from "expo-router";

const C = {
  bg: "#080D16",
  panel: "#101927",
  panel2: "#142235",
  line: "#23344A",
  text: "#F4F7FB",
  muted: "#8FA1B7",
  accent: "#B8F36B",
  accentDark: "#1C2C18",
  blue: "#76B7FF",
};

const modules = [
  { icon: "search-outline" as const, title: "Investigar veículo", desc: "Procedência e histórico", tag: "CONSULTA" },
  { icon: "pricetag-outline" as const, title: "Preço inteligente", desc: "FIPE e mercado", tag: "AVALIAÇÃO" },
  { icon: "analytics-outline" as const, title: "Radar de ofertas", desc: "Encontre oportunidades", tag: "MERCADO" },
  { icon: "construct-outline" as const, title: "Saúde mecânica", desc: "Problemas e manutenção", tag: "CUIDADOS" },
  { icon: "calculator-outline" as const, title: "Custo de propriedade", desc: "Quanto o carro realmente custa", tag: "FINANCEIRO" },
  { icon: "car-sport-outline" as const, title: "Minha garagem", desc: "Acompanhe seus veículos", tag: "GARAGEM" },
  { icon: "git-compare-outline" as const, title: "Comparar veículos", desc: "Veja onde cada opção ganha ou perde", tag: "DECISÃO" },
];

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
  const [searchMode, setSearchMode] = useState<"plate" | "vehicle">("plate");
  const [notice, setNotice] = useState("");
  const normalized = useMemo(() => query.trim().toUpperCase(), [query]);

  function startSearch() {
    if (!normalized) {
      setNotice(searchMode === "plate" ? "Digite a placa do veículo para começar." : "Digite uma marca ou modelo para começar.");
      return;
    }

    if (searchMode === "plate") {
      const plate = normalized.replace(/[^A-Z0-9]/g, "");
      const isValidPlate = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(plate);
      if (!isValidPlate) {
        setNotice("Placa inválida. Use o formato ABC1234 ou ABC1D23.");
        return;
      }
      router.push({ pathname: "/investigate", params: { plate } });
      return;
    }

    router.push({ pathname: "/investigate", params: { query: normalized } });
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.topbar}>
          <View style={styles.brand}>
            <View style={styles.brandMark}><Ionicons name="aperture" size={21} color={C.bg} /></View>
            <View>
              <Text style={styles.brandName}>INVESTIGA<Text style={{ color: C.accent }}>CAR</Text></Text>
              <Text style={styles.brandSub}>INVESTIGAÇÃO VEICULAR PARA DECIDIR MELHOR</Text>
            </View>
          </View>
          <Pressable onPress={() => router.push("/profile")} style={styles.avatar} accessibilityRole="button" accessibilityLabel="Perfil">
            <Ionicons name="person-outline" size={18} color={C.text} />
          </Pressable>
        </View>

        <View style={styles.hero}>
          <View pointerEvents="none" style={styles.heroGlow} />
          <View style={styles.pill}><View style={styles.liveDot} /><Text style={styles.pillText}>CENTRAL DE INVESTIGAÇÃO VEICULAR</Text></View>
          <Text style={styles.heroTitle}>Antes de comprar,{ "\n" }<Text style={styles.heroAccent}>saiba tudo.</Text></Text>
          <Text style={styles.heroCopy}>Investigue, avalie e entenda o verdadeiro custo de um veículo. Uma decisão melhor começa com informação.</Text>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={20} color={C.muted} />
            <TextInput
              value={query}
              onChangeText={(value) => { setQuery(value); setNotice(""); }}
              placeholder={searchMode === "plate" ? "Digite a placa (ABC1D23)" : "Digite a marca ou modelo do veículo"}
              placeholderTextColor="#71839A"
              autoCapitalize="characters"
              returnKeyType="search"
              onSubmitEditing={startSearch}
              style={styles.searchInput}
              accessibilityLabel={searchMode === "plate" ? "Placa do veículo" : "Marca ou modelo do veículo"}
            />
            <Pressable onPress={startSearch} style={styles.searchButton} accessibilityRole="button">
              <Ionicons name="arrow-forward" size={20} color={C.bg} />
            </Pressable>
          </View>
          {notice ? <Text style={styles.notice}>{notice}</Text> : <Text style={styles.helper}>{searchMode === "plate" ? "Busca inicial pela placa. A consulta oficial depende de fonte autorizada." : "Busca manual por marca ou modelo."}</Text>}
          <Pressable
            onPress={() => { setSearchMode(searchMode === "plate" ? "vehicle" : "plate"); setQuery(""); setNotice(""); }}
            accessibilityRole="button"
            style={styles.searchModeToggle}
          >
            <Text style={styles.searchModeToggleText}>
              {searchMode === "plate" ? "Prefere buscar por marca ou modelo?" : "Voltar para busca pela placa"}
            </Text>
          </Pressable>
          <View style={styles.heroFoot}>
            <View style={styles.heroStat}><Ionicons name="shield-checkmark-outline" size={15} color={C.accent} /><Text style={styles.heroStatText}>Fontes identificadas</Text></View>
            <View style={styles.heroStat}><Ionicons name="sparkles-outline" size={15} color={C.accent} /><Text style={styles.heroStatText}>Análise inteligente</Text></View>
          </View>
        </View>

        <SectionTitle eyebrow="FERRAMENTAS" title="Tudo sobre o veículo" action="VER MÓDULOS" />
        <View style={styles.grid}>
          {modules.map((item, index) => (
            <Pressable key={item.title} onPress={() => { if (index === 0) router.push("/investigate"); else if (index === 1 || index === 4) router.push("/evaluate"); else if (index === 5) router.push("/garage"); else if (index === 6) router.push("/compare"); else setNotice(item.title + " ainda não está disponível nesta versão."); }} style={({ pressed }) => [styles.module, pressed && styles.pressed]}>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { width: "100%", maxWidth: 1120, alignSelf: "center", paddingHorizontal: 22, paddingTop: 12, paddingBottom: 48 },
  topbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 34 },
  brand: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandMark: { width: 39, height: 39, borderRadius: 13, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  brandName: { color: C.text, fontSize: 14, fontWeight: "900", letterSpacing: 1.1 },
  brandSub: { color: C.muted, fontSize: 8, letterSpacing: 1.05, marginTop: 3 },
  avatar: { height: 39, width: 39, borderRadius: 20, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  hero: { backgroundColor: C.panel, borderColor: C.line, borderWidth: 1, borderRadius: 26, padding: 24, overflow: "hidden", marginBottom: 36, position: "relative" },
  heroGlow: { position: "absolute", width: 230, height: 230, borderRadius: 120, backgroundColor: "#1C3522", opacity: 0.48, right: -105, top: -115 },
  pill: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: "#344A36", borderRadius: 30, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: "#17251C" },
  liveDot: { width: 6, height: 6, borderRadius: 4, backgroundColor: C.accent },
  pillText: { color: C.accent, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  heroTitle: { color: C.text, fontSize: 43, lineHeight: 48, fontWeight: "800", letterSpacing: -1.7, marginTop: 25 },
  heroAccent: { color: C.accent },
  heroCopy: { color: "#A9B7C8", fontSize: 14, lineHeight: 22, maxWidth: 520, marginTop: 13, marginBottom: 23 },
  searchBox: { backgroundColor: "#F3F6F2", borderRadius: 14, minHeight: 58, padding: 7, paddingLeft: 15, flexDirection: "row", alignItems: "center", gap: 10 },
  searchInput: { flex: 1, color: "#14202B", fontSize: 13, minWidth: 0, ...(Platform.OS === "web" ? { outlineStyle: "none" as any } : {}) },
  searchButton: { width: 44, height: 44, borderRadius: 11, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  helper: { color: C.muted, fontSize: 10, marginTop: 10 },
  searchModeToggle: { alignSelf: "flex-start", paddingVertical: 9 },
  searchModeToggleText: { color: C.blue, fontSize: 11, fontWeight: "700" },
  notice: { color: C.accent, fontSize: 11, lineHeight: 17, marginTop: 10 },
  heroFoot: { flexDirection: "row", flexWrap: "wrap", gap: 18, marginTop: 24 },
  heroStat: { flexDirection: "row", alignItems: "center", gap: 7 },
  heroStatText: { color: "#C2CFDC", fontSize: 10, fontWeight: "600" },
  sectionTitle: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 15 },
  eyebrow: { color: C.accent, fontSize: 9, fontWeight: "800", letterSpacing: 1.7, marginBottom: 6 },
  sectionHeading: { color: C.text, fontSize: 23, fontWeight: "700", letterSpacing: -0.6 },
  sectionAction: { color: C.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 30 },
  module: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, minHeight: 158, flexGrow: 1, flexBasis: "30%" },
  pressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
  moduleTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  moduleIcon: { width: 39, height: 39, borderRadius: 12, backgroundColor: C.accentDark, alignItems: "center", justifyContent: "center" },
  moduleTag: { color: C.muted, fontSize: 8, fontWeight: "800", letterSpacing: 1.1, marginBottom: 5 },
  moduleTitle: { color: C.text, fontSize: 14, fontWeight: "700", marginBottom: 5 },
  moduleDesc: { color: C.muted, fontSize: 10, lineHeight: 15 },
  insight: { backgroundColor: "#111E1B", borderColor: "#2C4933", borderWidth: 1, borderRadius: 18, padding: 18, flexDirection: "row", gap: 13, marginBottom: 32 },
  insightIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#1D3323", alignItems: "center", justifyContent: "center" },
  insightEyebrow: { color: C.accent, fontSize: 8, fontWeight: "800", letterSpacing: 1.4, marginBottom: 5 },
  insightTitle: { color: C.text, fontSize: 16, fontWeight: "700", marginBottom: 5 },
  insightCopy: { color: "#A8B8AE", fontSize: 11, lineHeight: 17 },
  footer: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 17, alignItems: "center", gap: 6 },
  footerBrand: { color: "#A9B7C8", fontSize: 9, fontWeight: "800", letterSpacing: 1.2 },
  footerText: { color: "#66788D", fontSize: 9, textAlign: "center" },
});
