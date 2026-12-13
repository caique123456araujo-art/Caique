import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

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

  useEffect(() => {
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
  }, []);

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
    await Share.share({ title: 'Catálogo de veículos', message: preview });
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>CATÁLOGO</Text>
      <Text style={styles.title}>Vários carros, uma mensagem</Text>
      <Text style={styles.subtitle}>
        Selecione os veículos e gere uma mensagem única com preço, FIPE e desconto para
        mandar no WhatsApp. Tudo local e sem custo.
      </Text>

      {message ? <Text style={styles.message}>{message}</Text> : null}

      {loaded && vehicles.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Estoque vazio</Text>
          <Text style={styles.help}>Cadastre veículos no estoque para montar o catálogo.</Text>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/stock')}>
            <Text style={styles.primaryButtonText}>Ir para o estoque</Text>
          </Pressable>
        </View>
      ) : null}

      {vehicles.length > 0 ? (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>1. Selecione os veículos</Text>
            <View style={styles.chips}>
              <Pressable
                style={styles.chip}
                onPress={() => setSelectedIds(eligible.map((vehicle) => vehicle.id))}
              >
                <Text style={styles.chipText}>Selecionar todos</Text>
              </Pressable>
              <Pressable style={styles.chip} onPress={() => setSelectedIds([])}>
                <Text style={styles.chipText}>Limpar</Text>
              </Pressable>
              <Pressable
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
                <Pressable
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
            <Pressable style={styles.shareButton} onPress={shareCatalog}>
              <Text style={styles.primaryButtonText}>Compartilhar catálogo</Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F7FB' },
  content: { padding: 20, paddingBottom: 40 },
  eyebrow: { color: '#2563EB', fontWeight: '800', letterSpacing: 1 },
  title: { color: '#0F172A', fontSize: 30, fontWeight: '900', marginTop: 6 },
  subtitle: { color: '#475569', fontSize: 16, lineHeight: 23, marginTop: 8, marginBottom: 16 },
  message: { backgroundColor: '#DBEAFE', color: '#1E3A8A', padding: 12, borderRadius: 12, marginBottom: 16, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTitle: { color: '#0F172A', fontSize: 21, fontWeight: '900', marginBottom: 10 },
  label: { color: '#334155', fontWeight: '800', marginTop: 14, marginBottom: 6 },
  help: { color: '#64748B', lineHeight: 20, marginTop: 6 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, color: '#0F172A', fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FFFFFF' },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { color: '#334155', fontWeight: '800' },
  chipTextActive: { color: '#FFFFFF' },
  vehicle: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 14, marginTop: 10 },
  vehicleActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  checkbox: { fontSize: 24, color: '#2563EB' },
  vehicleBody: { flex: 1 },
  vehicleTitle: { color: '#0F172A', fontWeight: '900', fontSize: 16 },
  vehiclePrice: { color: '#2563EB', fontWeight: '900' },
  stats: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, marginTop: 16 },
  stat: { color: '#334155', fontWeight: '800', marginVertical: 2 },
  preview: { backgroundColor: '#DCFCE7', color: '#14532D', borderRadius: 14, padding: 16, lineHeight: 22, fontSize: 15 },
  primaryButton: { backgroundColor: '#2563EB', borderRadius: 14, padding: 15, alignItems: 'center', marginTop: 16 },
  shareButton: { backgroundColor: '#16A34A', borderRadius: 14, padding: 15, alignItems: 'center', marginTop: 16 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
});
