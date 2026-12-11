import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

const C = { bg: "#080D16", panel: "#101927", line: "#23344A", text: "#F4F7FB", muted: "#8FA1B7", accent: "#B8F36B" };
type Vehicle = { id: number; make: string; model: string; year: string; plate: string };

export default function GarageScreen() {
  const router = useRouter();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [adding, setAdding] = useState(false);
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [plate, setPlate] = useState("");
  const [error, setError] = useState("");

  function addVehicle() {
    setError("");
    if (!make.trim() || !model.trim()) {
      setError("Informe pelo menos a marca e o modelo.");
      return;
    }
    if (year.trim() && !/^\d{4}$/.test(year.trim())) {
      setError("Informe o ano com quatro dígitos.");
      return;
    }
    setVehicles(current => [...current, { id: Date.now(), make: make.trim(), model: model.trim(), year: year.trim(), plate: plate.trim().toUpperCase() }]);
    setMake(""); setModel(""); setYear(""); setPlate(""); setAdding(false);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Voltar</Text></Pressable>
        <Text style={styles.eyebrow}>GARAGEM PESSOAL</Text>
        <Text style={styles.title}>Minha garagem</Text>
        <Text style={styles.subtitle}>Reúna os veículos que deseja acompanhar e consultar.</Text>

        <View style={styles.summary}>
          <Text style={styles.count}>{vehicles.length}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle}>{vehicles.length === 1 ? "veículo nesta sessão" : "veículos nesta sessão"}</Text>
            <Text style={styles.summaryText}>Os cadastros desta versão ainda não são salvos permanentemente.</Text>
          </View>
        </View>

        {vehicles.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.carIcon}><Text style={styles.carEmoji}>▰</Text></View>
            <Text style={styles.emptyTitle}>Sua garagem está vazia.</Text>
            <Text style={styles.emptyText}>Você ainda não adicionou nenhum veículo. Isso não impede o acesso à garagem: comece cadastrando o primeiro.</Text>
            <Pressable onPress={() => setAdding(true)} style={styles.primary}><Text style={styles.primaryText}>ADICIONAR PRIMEIRO VEÍCULO</Text></Pressable>
          </View>
        ) : (
          <>
            {vehicles.map(vehicle => (
              <View key={vehicle.id} style={styles.vehicle}>
                <View style={styles.vehicleIcon}><Text style={styles.carEmoji}>▰</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.vehicleName}>{vehicle.make} {vehicle.model}</Text>
                  <Text style={styles.vehicleMeta}>{[vehicle.year, vehicle.plate].filter(Boolean).join(" · ") || "Identificação complementar não informada"}</Text>
                </View>
                <Pressable onPress={() => router.push({ pathname: "/investigate", params: vehicle.plate ? { plate: vehicle.plate } : { query: [vehicle.make, vehicle.model, vehicle.year].filter(Boolean).join(" ") } })}><Text style={styles.link}>INVESTIGAR</Text></Pressable>
              </View>
            ))}
            <Pressable onPress={() => setAdding(true)} style={styles.primary}><Text style={styles.primaryText}>+ ADICIONAR VEÍCULO</Text></Pressable>
          </>
        )}

        {adding ? (
          <View style={styles.form}>
            <Text style={styles.formTitle}>Novo veículo</Text>
            <Text style={styles.label}>MARCA *</Text>
            <TextInput value={make} onChangeText={setMake} placeholder="Ex.: Toyota" placeholderTextColor="#71839A" style={styles.input} />
            <Text style={styles.label}>MODELO E VERSÃO *</Text>
            <TextInput value={model} onChangeText={setModel} placeholder="Ex.: Corolla XEi" placeholderTextColor="#71839A" style={styles.input} />
            <Text style={styles.label}>ANO-MODELO</Text>
            <TextInput value={year} onChangeText={setYear} placeholder="Ex.: 2021" placeholderTextColor="#71839A" keyboardType="number-pad" maxLength={4} style={styles.input} />
            <Text style={styles.label}>PLACA (OPCIONAL)</Text>
            <TextInput value={plate} onChangeText={v => setPlate(v.toUpperCase())} placeholder="ABC1D23" placeholderTextColor="#71839A" autoCapitalize="characters" maxLength={8} style={styles.input} />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.actions}>
              <Pressable onPress={() => { setAdding(false); setError(""); }} style={styles.cancel}><Text style={styles.cancelText}>CANCELAR</Text></Pressable>
              <Pressable onPress={addVehicle} style={styles.primarySmall}><Text style={styles.primaryText}>SALVAR NA SESSÃO</Text></Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.note}>
          <Text style={styles.noteTitle}>SOBRE SEUS DADOS</Text>
          <Text style={styles.noteText}>Nesta versão, os veículos adicionados ficam apenas no estado desta tela e podem desaparecer ao sair dela ou recarregar o aplicativo. A gravação permanente será ligada quando a camada de armazenamento estiver implementada.</Text>
        </View>
        <Text style={styles.footer}>INVESTIGACAR · MINHA GARAGEM</Text>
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
  subtitle: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 9, marginBottom: 20 },
  summary: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 16, marginBottom: 15 },
  count: { color: C.accent, fontSize: 30, fontWeight: "900" },
  summaryTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  summaryText: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  empty: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 22, alignItems: "center" },
  carIcon: { width: 58, height: 58, borderRadius: 18, backgroundColor: "#1C2C18", alignItems: "center", justifyContent: "center", marginBottom: 15 },
  carEmoji: { color: C.accent, fontSize: 25, fontWeight: "900" },
  emptyTitle: { color: C.text, fontSize: 17, fontWeight: "800", textAlign: "center" },
  emptyText: { color: C.muted, fontSize: 12, lineHeight: 19, textAlign: "center", marginTop: 8, maxWidth: 430 },
  primary: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 15, paddingHorizontal: 18, alignItems: "center", marginTop: 18, alignSelf: "stretch" },
  primarySmall: { backgroundColor: C.accent, borderRadius: 10, paddingVertical: 13, paddingHorizontal: 16, alignItems: "center", flex: 1 },
  primaryText: { color: C.bg, fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  vehicle: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 15, padding: 14, marginBottom: 10 },
  vehicleIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: "#1C2C18", alignItems: "center", justifyContent: "center" },
  vehicleName: { color: C.text, fontSize: 13, fontWeight: "800" },
  vehicleMeta: { color: C.muted, fontSize: 10, marginTop: 5 },
  link: { color: C.accent, fontSize: 9, fontWeight: "900" },
  form: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 16, marginTop: 16 },
  formTitle: { color: C.text, fontSize: 16, fontWeight: "800", marginBottom: 13 },
  label: { color: "#C7D2DF", fontSize: 10, fontWeight: "800", marginTop: 12, marginBottom: 7 },
  input: { backgroundColor: "#0A1320", borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, color: C.text, fontSize: 13 },
  error: { color: "#FF9C9C", fontSize: 11, marginTop: 10 },
  actions: { flexDirection: "row", gap: 9, marginTop: 15 },
  cancel: { borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingVertical: 13, paddingHorizontal: 14, alignItems: "center" },
  cancelText: { color: C.muted, fontSize: 10, fontWeight: "800" },
  note: { backgroundColor: "#282316", borderWidth: 1, borderColor: "#62502B", borderRadius: 13, padding: 14, marginTop: 16 },
  noteTitle: { color: "#F6C66A", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  noteText: { color: "#D6C9A7", fontSize: 10, lineHeight: 16, marginTop: 7 },
  footer: { color: "#66788D", fontSize: 9, fontWeight: "700", letterSpacing: 1, textAlign: "center", marginTop: 22 }
});
