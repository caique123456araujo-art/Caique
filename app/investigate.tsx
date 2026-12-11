import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

const C = { bg: "#080D16", panel: "#101927", line: "#23344A", text: "#F4F7FB", muted: "#8FA1B7", accent: "#B8F36B", blue: "#76B7FF", warning: "#F6C66A" };

export default function InvestigateScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ plate?: string; query?: string }>();
  const [plate, setPlate] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [mode, setMode] = useState<"plate" | "vehicle">("plate");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof params.plate === "string" && params.plate) {
      setPlate(params.plate.toUpperCase());
      setMode("plate");
    }
    if (typeof params.query === "string" && params.query) {
      setVehicle(params.query);
      setMode("vehicle");
    }
  }, [params.plate, params.query]);

  function prepareInvestigation() {
    setError("");
    setReady(false);
    if (mode === "plate") {
      const normalized = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(normalized)) {
        setError("Informe uma placa válida no formato ABC1234 ou ABC1D23.");
        return;
      }
      setPlate(normalized);
    } else if (!vehicle.trim()) {
      setError("Informe a marca, o modelo ou a versão do veículo.");
      return;
    }
    setReady(true);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Voltar</Text></Pressable>
        <Text style={styles.eyebrow}>CONSULTA · INVESTIGAÇÃO VEICULAR</Text>
        <Text style={styles.title}>Investigue antes de decidir.</Text>
        <Text style={styles.subtitle}>Comece pela placa ou identifique o veículo manualmente. A abertura desta tela não depende de informar os dados.</Text>

        <View style={styles.panel}>
          <View style={styles.tabs}>
            <Pressable onPress={() => { setMode("plate"); setError(""); setReady(false); }} style={[styles.tab, mode === "plate" && styles.activeTab]}><Text style={[styles.tabText, mode === "plate" && styles.activeTabText]}>Por placa</Text></Pressable>
            <Pressable onPress={() => { setMode("vehicle"); setError(""); setReady(false); }} style={[styles.tab, mode === "vehicle" && styles.activeTab]}><Text style={[styles.tabText, mode === "vehicle" && styles.activeTabText]}>Marca e modelo</Text></Pressable>
          </View>
          {mode === "plate" ? (
            <View style={styles.field}>
              <Text style={styles.label}>PLACA DO VEÍCULO</Text>
              <TextInput value={plate} onChangeText={v => { setPlate(v.toUpperCase()); setError(""); setReady(false); }} placeholder="ABC1D23" placeholderTextColor="#71839A" autoCapitalize="characters" maxLength={8} style={styles.input} />
              <Text style={styles.hint}>Aceita os padrões antigo e Mercosul.</Text>
            </View>
          ) : (
            <View style={styles.field}>
              <Text style={styles.label}>MARCA, MODELO E VERSÃO</Text>
              <TextInput value={vehicle} onChangeText={v => { setVehicle(v); setError(""); setReady(false); }} placeholder="Ex.: Honda Civic EXL 2020" placeholderTextColor="#71839A" style={styles.input} />
            </View>
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable onPress={prepareInvestigation} style={styles.primary}><Text style={styles.primaryText}>PREPARAR INVESTIGAÇÃO</Text></Pressable>
        </View>

        {ready ? (
          <View style={styles.notice}>
            <Text style={styles.noticeTitle}>IDENTIFICAÇÃO REGISTRADA NESTA SESSÃO</Text>
            <Text style={styles.noticeBody}>{mode === "plate" ? `Placa informada: ${plate}` : `Veículo informado: ${vehicle.trim()}`}</Text>
            <Text style={styles.noticeBody}>Nenhuma consulta oficial foi executada. Histórico, leilão, sinistros, restrições e débitos permanecem como “não consultados” até existir integração com fontes autorizadas.</Text>
            <Pressable onPress={() => router.push({ pathname: "/evaluate", params: mode === "plate" ? { plate } : { query: vehicle.trim() } })} style={styles.secondary}><Text style={styles.secondaryText}>CONTINUAR PARA AVALIAÇÃO</Text></Pressable>
          </View>
        ) : null}

        <View style={styles.evidence}>
          <Text style={styles.evidenceTitle}>ESCOPO DA INVESTIGAÇÃO</Text>
          {["Identificação e dados do veículo", "Histórico de leilão e sinistros", "Restrições e débitos", "Fontes, data e situação de cada consulta"].map(item => <View key={item} style={styles.row}><Text style={styles.bullet}>•</Text><Text style={styles.rowText}>{item}</Text></View>)}
          <Text style={styles.hint}>Os itens acima são o escopo planejado. Nesta versão, não há consulta automática a bases oficiais.</Text>
        </View>
        <Text style={styles.footer}>INVESTIGACAR · INFORMAÇÃO, NÃO PROMESSA</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 48 },
  back: { alignSelf: "flex-start", paddingVertical: 10, paddingHorizontal: 4 },
  backText: { color: C.accent, fontSize: 14, fontWeight: "700" },
  eyebrow: { color: C.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1.5, marginTop: 12 },
  title: { color: C.text, fontSize: 30, lineHeight: 36, fontWeight: "800", marginTop: 8 },
  subtitle: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 10, marginBottom: 22 },
  panel: { backgroundColor: C.panel, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 17 },
  tabs: { flexDirection: "row", gap: 8 },
  tab: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 11, alignItems: "center" },
  activeTab: { backgroundColor: "#1C2C18", borderColor: C.accent },
  tabText: { color: C.muted, fontSize: 12, fontWeight: "700" },
  activeTabText: { color: C.accent },
  field: { marginTop: 18 },
  label: { color: "#C7D2DF", fontSize: 10, fontWeight: "800", letterSpacing: 1, marginBottom: 8 },
  input: { backgroundColor: "#0A1320", borderWidth: 1, borderColor: C.line, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 13, color: C.text, fontSize: 15 },
  hint: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 8 },
  error: { color: "#FF9C9C", fontSize: 11, marginTop: 12 },
  primary: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 15, alignItems: "center", marginTop: 18 },
  primaryText: { color: C.bg, fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  notice: { backgroundColor: "#111E1B", borderColor: "#2C4933", borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 16 },
  noticeTitle: { color: C.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  noticeBody: { color: "#C7D2DF", fontSize: 12, lineHeight: 18, marginTop: 9 },
  secondary: { borderWidth: 1, borderColor: C.accent, borderRadius: 10, padding: 13, alignItems: "center", marginTop: 15 },
  secondaryText: { color: C.accent, fontSize: 10, fontWeight: "900", letterSpacing: 0.7 },
  evidence: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 16, marginTop: 16 },
  evidenceTitle: { color: C.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  row: { flexDirection: "row", gap: 9, marginTop: 12 },
  bullet: { color: C.accent, fontSize: 13 },
  rowText: { color: "#C7D2DF", fontSize: 11, flex: 1 },
  footer: { color: "#66788D", fontSize: 9, fontWeight: "700", letterSpacing: 1, textAlign: "center", marginTop: 22 }
});
