import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FeedbackToast } from "../src/components/ui";
import { DEFAULT_PRICING_BAND_PERCENTS } from "../src/domain/inventory/vehicle-stock";

type StoryTemplate = "dark" | "light" | "blue";
const STOCK_KEY = "investigacar.stock.v1";
const STORY_KEY = "investigacar.story.v1";

const TEMPLATES: Array<{ id: StoryTemplate; label: string }> = [
  { id: "dark", label: "Escuro premium" },
  { id: "light", label: "Claro limpo" },
  { id: "blue", label: "Azul forte" },
];

export default function SettingsScreen() {
  const [brand, setBrand] = useState("");
  const [contact, setContact] = useState("");
  const [logoUri, setLogoUri] = useState<string | undefined>();
  const [template, setTemplate] = useState<StoryTemplate>("dark");
  const [repasse, setRepasse] = useState(String(DEFAULT_PRICING_BAND_PERCENTS.repasse));
  const [lojista, setLojista] = useState(String(DEFAULT_PRICING_BAND_PERCENTS.lojista));
  const [portal, setPortal] = useState(String(DEFAULT_PRICING_BAND_PERCENTS.portal));
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [storyRaw, stockRaw] = await Promise.all([
            AsyncStorage.getItem(STORY_KEY),
            AsyncStorage.getItem(STOCK_KEY),
          ]);
          if (!active) return;
          const story = storyRaw ? JSON.parse(storyRaw) : {};
          const stock = stockRaw ? JSON.parse(stockRaw) : {};
          setBrand(story.brand ?? "");
          setContact(story.contactPhone ?? stock.contactPhone ?? "");
          setLogoUri(story.logoUri);
          setTemplate(["dark", "light", "blue"].includes(story.template) ? story.template : "dark");
          setRepasse(String(stock.pricingBandPercents?.repasse ?? DEFAULT_PRICING_BAND_PERCENTS.repasse));
          setLojista(String(stock.pricingBandPercents?.lojista ?? DEFAULT_PRICING_BAND_PERCENTS.lojista));
          setPortal(String(stock.pricingBandPercents?.portal ?? DEFAULT_PRICING_BAND_PERCENTS.portal));
          setLoaded(true);
        } catch {
          if (active) setMessage("Não consegui ler seus ajustes. Nada foi alterado.");
        }
      })();
      return () => {
        active = false;
      };
    }, []),
  );

  async function pickLogo() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setMessage("Permissão de fotos negada. Você pode usar as iniciais da marca.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });
      if (!result.canceled && result.assets[0]) {
        setLogoUri(result.assets[0].uri);
        setMessage("Logo escolhida. Toque em Salvar ajustes.");
      }
    } catch {
      setMessage("Não consegui abrir suas fotos agora.");
    }
  }

  async function save() {
    const bands = {
      repasse: Number(repasse.replace(",", ".")),
      lojista: Number(lojista.replace(",", ".")),
      portal: Number(portal.replace(",", ".")),
    };
    if (Object.values(bands).some((value) => !Number.isFinite(value) || value < 1 || value > 200)) {
      setMessage("As faixas precisam ficar entre 1% e 200% da FIPE.");
      return;
    }
    try {
      const [storyRaw, stockRaw] = await Promise.all([
        AsyncStorage.getItem(STORY_KEY),
        AsyncStorage.getItem(STOCK_KEY),
      ]);
      const story = storyRaw ? JSON.parse(storyRaw) : {};
      const stock = stockRaw ? JSON.parse(stockRaw) : { vehicles: [] };
      await Promise.all([
        AsyncStorage.setItem(
          STORY_KEY,
          JSON.stringify({ ...story, brand: brand.trim(), contactPhone: contact.trim(), logoUri, template }),
        ),
        AsyncStorage.setItem(
          STOCK_KEY,
          JSON.stringify({ ...stock, pricingBandPercents: bands, contactPhone: contact.trim() }),
        ),
      ]);
      setMessage("Ajustes salvos. Estoque, Story, catálogo e proposta já usam esses dados.");
    } catch {
      setMessage("Não consegui salvar os ajustes.");
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>UMA VEZ SÓ, USA EM TUDO</Text>
          <Text style={styles.title}>Ajustes da operação</Text>
          <Text style={styles.subtitle}>
            Marca, contato, logo e faixas ficam salvos aqui. Você não redigita isso em cada tela.
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sua marca</Text>
            <Text style={styles.label}>Nome da loja ou seu nome comercial</Text>
            <TextInput value={brand} onChangeText={setBrand} placeholder="Ex.: Caique Veículos" placeholderTextColor="#64748B" style={styles.input} />
            <Text style={styles.label}>WhatsApp / contato</Text>
            <TextInput value={contact} onChangeText={setContact} placeholder="(11) 99999-9999" placeholderTextColor="#64748B" keyboardType="phone-pad" style={styles.input} />
            <View style={styles.row}>
              {logoUri ? <Image source={{ uri: logoUri }} style={styles.logo} /> : <View style={styles.logoFallback}><Text style={styles.logoText}>{(brand.trim()[0] ?? "C").toUpperCase()}</Text></View>}
              <Pressable accessibilityRole="button" onPress={pickLogo} style={styles.secondary}>
                <Text style={styles.secondaryText}>{logoUri ? "Trocar logo" : "Escolher logo"}</Text>
              </Pressable>
              {logoUri ? (
                <Pressable accessibilityRole="button" onPress={() => setLogoUri(undefined)} style={styles.secondary}>
                  <Text style={styles.secondaryText}>Remover</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Faixas de preço</Text>
            <Text style={styles.help}>Percentuais sobre a FIPE informada. São suas premissas, não preços de mercado inventados.</Text>
            <View style={styles.row}>
              <View style={styles.field}><Text style={styles.label}>Repasse %</Text><TextInput value={repasse} onChangeText={setRepasse} keyboardType="decimal-pad" style={styles.input} /></View>
              <View style={styles.field}><Text style={styles.label}>Lojista %</Text><TextInput value={lojista} onChangeText={setLojista} keyboardType="decimal-pad" style={styles.input} /></View>
              <View style={styles.field}><Text style={styles.label}>Portal %</Text><TextInput value={portal} onChangeText={setPortal} keyboardType="decimal-pad" style={styles.input} /></View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Story padrão</Text>
            <View style={styles.chips}>
              {TEMPLATES.map((item) => (
                <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: template === item.id }} onPress={() => setTemplate(item.id)} style={[styles.chip, template === item.id && styles.chipActive]}>
                  <Text style={[styles.chipText, template === item.id && styles.chipTextActive]}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable accessibilityRole="button" disabled={!loaded} onPress={save} style={[styles.primary, !loaded && styles.disabled]}>
            <Text style={styles.primaryText}>Salvar ajustes</Text>
          </Pressable>

          <View style={styles.links}>
            <Pressable accessibilityRole="button" onPress={() => router.push("/backup")} style={styles.link}><Text style={styles.linkText}>Backup único</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push("/catalog")} style={styles.link}><Text style={styles.linkText}>Catálogo</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push("/proposal")} style={styles.link}><Text style={styles.linkText}>Proposta</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push("/evaluate")} style={styles.link}><Text style={styles.linkText}>Avaliar veículo</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push("/compare")} style={styles.link}><Text style={styles.linkText}>Comparar</Text></Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <FeedbackToast message={message} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#EEF3F9" },
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 120, gap: 16 },
  eyebrow: { color: "#0B63E5", fontSize: 11, fontWeight: "900", letterSpacing: 1.4 },
  title: { color: "#0B1B2E", fontSize: 32, fontWeight: "900" },
  subtitle: { color: "#5D7288", lineHeight: 21 },
  card: { backgroundColor: "#FFFFFF", borderColor: "#DCE6F1", borderWidth: 1, borderRadius: 20, padding: 18, gap: 12 },
  cardTitle: { color: "#0B1B2E", fontSize: 18, fontWeight: "900" },
  help: { color: "#5D7288", lineHeight: 20 },
  label: { color: "#334E68", fontWeight: "800", fontSize: 13 },
  input: { backgroundColor: "#F7FAFD", borderColor: "#CFDEEC", borderWidth: 1, borderRadius: 20, color: "#0B1B2E", paddingHorizontal: 14, paddingVertical: 13, fontSize: 16 },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  field: { flex: 1, gap: 7 },
  logo: { width: 56, height: 56, borderRadius: 24 },
  logoFallback: { width: 56, height: 56, borderRadius: 24, backgroundColor: "#0B63E5", alignItems: "center", justifyContent: "center" },
  logoText: { color: "#FFFFFF", fontSize: 24, fontWeight: "900" },
  secondary: { flex: 1, minHeight: 48, borderRadius: 20, borderWidth: 1, borderColor: "#CFDEEC", backgroundColor: "#F4F8FC", alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  secondaryText: { color: "#0B1B2E", fontWeight: "900", textAlign: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  chip: { minHeight: 46, borderRadius: 999, borderWidth: 1, borderColor: "#CFDEEC", backgroundColor: "#F4F8FC", paddingHorizontal: 15, justifyContent: "center" },
  chipActive: { backgroundColor: "#0B63E5", borderColor: "#0B63E5" },
  chipText: { color: "#334E68", fontWeight: "800" },
  chipTextActive: { color: "#FFFFFF" },
  primary: { minHeight: 56, borderRadius: 999, backgroundColor: "#0B63E5", alignItems: "center", justifyContent: "center" },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  disabled: { opacity: 0.45 },
  links: { gap: 10 },
  link: { minHeight: 52, borderRadius: 24, backgroundColor: "#FFFFFF", borderColor: "#DCE6F1", borderWidth: 1, justifyContent: "center", paddingHorizontal: 16 },
  linkText: { color: "#0B1B2E", fontWeight: "900" },
});
