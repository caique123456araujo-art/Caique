import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FeedbackToast } from '../src/components/ui';

import {
  buildCatalogMessage,
  catalogEligibleVehicles,
  catalogStats,
} from '../src/domain/inventory/catalog';
import {
  STOCK_STATUS_LABELS,
  type StockVehicle,
} from '../src/domain/inventory/vehicle-stock';

const STOCK_STORAGE_KEY = 'investigacar.stock.v1';
const STORY_STORAGE_KEY = 'investigacar.story.v1';

function money(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

export default function CatalogScreen() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [vehicles, setVehicles] = useState<StockVehicle[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [includeReserved, setIncludeReserved] = useState(false);
  const [brand, setBrand] = useState('InvestigaCar');
  const [contactPhone, setContactPhone] = useState('');
  const [title, setTitle] = useState('Oportunidades disponíveis');
  const [message, setMessage] = useState('');

  useFocusEffect(useCallback(() => {
    Promise.all([
      AsyncStorage.getItem(STOCK_STORAGE_KEY),
      AsyncStorage.getItem(STORY_STORAGE_KEY),
    ])
      .then(([stockRaw, storyRaw]) => {
        if (stockRaw) {
          const stock = JSON.parse(stockRaw) as {
            vehicles?: StockVehicle[];
            contactPhone?: string;
          };
          const loadedVehicles = stock.vehicles ?? [];
          setVehicles(loadedVehicles);
          setSelectedIds(catalogEligibleVehicles(loadedVehicles).map((vehicle) => vehicle.id));
          if (stock.contactPhone) setContactPhone(stock.contactPhone);
        }
        if (storyRaw) {
          const story = JSON.parse(storyRaw) as { brand?: string; contactPhone?: string };
          if (story.brand) setBrand(story.brand);
          if (story.contactPhone) setContactPhone(story.contactPhone);
        }
      })
      .catch(() => setMessage('Não consegui ler o estoque salvo neste aparelho.'))
      .finally(() => setLoaded(true));
  }, []));

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.getItem(STORY_STORAGE_KEY)
      .then((raw) => {
        const prev = raw ? JSON.parse(raw) : {};
        return AsyncStorage.setItem(STORY_STORAGE_KEY, JSON.stringify({ ...prev, brand, contactPhone }));
      })
      .catch(() => undefined);
  }, [loaded, brand, contactPhone]);

  const eligible = useMemo(
    () =>
      catalogEligibleVehicles(
        vehicles,
        includeReserved ? ['available', 'negotiation', 'reserved'] : ['available', 'negotiation'],
      ),
    [vehicles, includeReserved],
  );
  const selected = useMemo(
    () => eligible.filter((vehicle) => selectedIds.includes(vehicle.id)),
    [eligible, selectedIds],
  );
  const stats = useMemo(() => catalogStats(selected), [selected]);
  const preview = useMemo(() => {
    if (selected.length === 0) return '';
    return buildCatalogMessage(selected, { brand, contactPhone, title });
  }, [selected, brand, contactPhone, title]);

  function toggleVehicle(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  async function shareCatalog() {
    if (!preview) {
      setMessage('Selecione pelo menos um veículo.');
      return;
    }
    try { await Share.share({ title: 'Catálogo de veículos', message: preview }); setMessage('Catálogo pronto para enviar.'); } catch { setMessage('Não consegui abrir o compartilhamento neste aparelho.'); }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>CATÁLOGO</Text>
      <Text style={styles.title}>Vários carros, uma mensagem</Text>
      <Text style={styles.subtitle}>
        Selecione os veículos e gere uma mensagem única com preço, FIPE e desconto para
        mandar no WhatsApp. Tudo local e sem custo.
      </Text>

      
      {loaded && vehicles.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Estoque vazio</Text>
          <Text style={styles.help}>Cadastre veículos no estoque para montar o catálogo.</Text>
          <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={() => router.push('/stock')}>
            <Text style={styles.primaryButtonText}>Ir para o estoque</Text>
          </Pressable>
        </View>
      ) : null}

      {vehicles.length > 0 ? (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>1. Selecione os veículos</Text>
            <View style={styles.chips}>
              <Pressable accessibilityRole="button"
                style={styles.chip}
                onPress={() => setSelectedIds(eligible.map((vehicle) => vehicle.id))}
              >
                <Text style={styles.chipText}>Selecionar todos</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.chip} onPress={() => setSelectedIds([])}>
                <Text style={styles.chipText}>Limpar</Text>
              </Pressable>
              <Pressable accessibilityRole="button"
                style={[styles.chip, includeReserved && styles.chipActive]}
                onPress={() => setIncludeReserved((current) => !current)}
              >
                <Text style={[styles.chipText, includeReserved && styles.chipTextActive]}>
                  Incluir reservados
                </Text>
              </Pressable>
            </View>
            <Text style={styles.help}>
              Vendidos nunca entram. {selected.length} de {eligible.length} selecionado(s).
            </Text>

            {eligible.map((vehicle) => {
              const active = selectedIds.includes(vehicle.id);
              return (
                <Pressable accessibilityRole="button"
                  key={vehicle.id}
                  style={[styles.vehicle, active && styles.vehicleActive]}
                  onPress={() => toggleVehicle(vehicle.id)}
                >
                  <Text style={styles.checkbox}>{active ? '☑' : '☐'}</Text>
                  <View style={styles.vehicleBody}>
                    <Text style={styles.vehicleTitle}>
                      {vehicle.make} {vehicle.model} {vehicle.modelYear}
                    </Text>
                    <Text style={styles.help}>
                      {STOCK_STATUS_LABELS[vehicle.status]}
                      {vehicle.odometerKm !== undefined
                        ? ` • ${vehicle.odometerKm.toLocaleString('pt-BR')} km`
                        : ''}
                      {vehicle.fipePrice ? ` • FIPE ${money(vehicle.fipePrice)}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.vehiclePrice}>{money(vehicle.askingPrice)}</Text>
                </Pressable>
              );
            })}
            {eligible.length === 0 ? (
              <Text style={styles.help}>Nenhum veículo disponível ou em negociação no estoque.</Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>2. Ajuste a mensagem</Text>
            <Text style={styles.label}>Título</Text>
            <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Oportunidades disponíveis" />
            <Text style={styles.label}>Nome da loja / marca</Text>
            <TextInput style={styles.input} value={brand} onChangeText={setBrand} placeholder="Sua loja" />
            <Text style={styles.label}>Contato para propostas</Text>
            <TextInput style={styles.input} value={contactPhone} onChangeText={setContactPhone} keyboardType="phone-pad" placeholder="(11) 99999-9999" />

            <View style={styles.stats}>
              <Text style={styles.stat}>{stats.totalVehicles} veículo(s)</Text>
              <Text style={styles.stat}>Total anunciado: {money(stats.totalAskingPrice)}</Text>
              <Text style={styles.stat}>{stats.belowFipeCount} abaixo da FIPE informada</Text>
              {stats.averageDiscountPercent !== undefined ? (
                <Text style={styles.stat}>
                  Desconto médio vs FIPE: {stats.averageDiscountPercent.toFixed(1)}%
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>3. Pré-visualização</Text>
            {preview ? (
              <Text selectable style={styles.preview}>{preview}</Text>
            ) : (
              <Text style={styles.help}>Selecione pelo menos um veículo para ver a mensagem.</Text>
            )}
            <Pressable accessibilityRole="button" style={styles.shareButton} onPress={shareCatalog}>
              <Text style={styles.primaryButtonText}>Compartilhar catálogo</Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </ScrollView>
    </KeyboardAvoidingView>
    <FeedbackToast message={message} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#EEF3F9' },
  content: { padding: 20, paddingBottom: 112 },
  eyebrow: { color: '#0B63E5', fontWeight: '800', letterSpacing: 1 },
  title: { color: '#0B1B2E', fontSize: 30, fontWeight: '900', marginTop: 6 },
  subtitle: { color: '#5D7288', fontSize: 16, lineHeight: 23, marginTop: 8, marginBottom: 16 },
  message: { backgroundColor: '#E7F7E9', color: '#147A32', padding: 12, borderRadius: 26, marginBottom: 16, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 26, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: '#DCE6F1' },
  cardTitle: { color: '#0B1B2E', fontSize: 21, fontWeight: '900', marginBottom: 10 },
  label: { color: '#334E68', fontWeight: '800', marginTop: 14, marginBottom: 6 },
  help: { color: '#5D7288', lineHeight: 20, marginTop: 6 },
  input: { backgroundColor: '#F7FAFD', borderWidth: 1, borderColor: '#CFDEEC', borderRadius: 26, paddingHorizontal: 12, paddingVertical: 11, color: '#0B1B2E', fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#CFDEEC', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#FFFFFF' },
  chipActive: { backgroundColor: '#0B63E5', borderColor: '#0B63E5' },
  chipText: { color: '#334E68', fontWeight: '800' },
  chipTextActive: { color: '#FFFFFF' },
  vehicle: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#DCE6F1', borderRadius: 20, padding: 14, marginTop: 10 },
  vehicleActive: { borderColor: '#0B63E5', backgroundColor: '#EAF3FF' },
  checkbox: { fontSize: 24, color: '#0B63E5' },
  vehicleBody: { flex: 1 },
  vehicleTitle: { color: '#0B1B2E', fontWeight: '900', fontSize: 16 },
  vehiclePrice: { color: '#0B63E5', fontWeight: '900' },
  stats: { backgroundColor: '#F7FAFD', borderRadius: 26, padding: 12, marginTop: 16 },
  stat: { color: '#334E68', fontWeight: '800', marginVertical: 2 },
  preview: { backgroundColor: '#123524', color: '#147A32', borderRadius: 20, padding: 16, lineHeight: 22, fontSize: 15 },
  primaryButton: { backgroundColor: '#0B63E5', borderRadius: 999, padding: 15, alignItems: 'center', marginTop: 16 },
  shareButton: { backgroundColor: '#16A34A', borderRadius: 20, padding: 15, alignItems: 'center', marginTop: 16 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
});
