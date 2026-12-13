import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import ViewShot from 'react-native-view-shot';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FeedbackToast } from '../src/components/ui';

import { buildStoryCard } from '../src/domain/inventory/story-card';
import type { StockVehicle } from '../src/domain/inventory/vehicle-stock';

const STOCK_STORAGE_KEY = 'investigacar.stock.v1';
const STORY_STORAGE_KEY = 'investigacar.story.v1';

type TemplateId = 'dark' | 'light' | 'blue';

const TEMPLATES: Record<
  TemplateId,
  { label: string; background: string; panel: string; text: string; muted: string; accent: string; price: string }
> = {
  dark: {
    label: 'Escuro premium',
    background: '#09090B',
    panel: '#18181B',
    text: '#FFFFFF',
    muted: '#D4D4D8',
    accent: '#FACC15',
    price: '#FACC15',
  },
  light: {
    label: 'Claro limpo',
    background: '#F8FAFC',
    panel: '#FFFFFF',
    text: '#0F172A',
    muted: '#475569',
    accent: '#2563EB',
    price: '#16A34A',
  },
  blue: {
    label: 'Azul forte',
    background: '#1D4ED8',
    panel: '#172554',
    text: '#FFFFFF',
    muted: '#DBEAFE',
    accent: '#FACC15',
    price: '#FFFFFF',
  },
};

interface StorySettings {
  brand: string;
  contactPhone: string;
  logoUri?: string;
  template: TemplateId;
}

export default function StoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const shotRef = useRef<ViewShot>(null);
  const [vehicles, setVehicles] = useState<StockVehicle[]>([]);
  const [selectedId, setSelectedId] = useState<string | undefined>(params.vehicleId);
  const [photos, setPhotos] = useState<string[]>([]);
  const [brand, setBrand] = useState('InvestigaCar');
  const [contactPhone, setContactPhone] = useState('');
  const [logoUri, setLogoUri] = useState<string | undefined>();
  const [template, setTemplate] = useState<TemplateId>('dark');
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [sharing, setSharing] = useState(false);

  useFocusEffect(useCallback(() => {
    let ok = true;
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
          setVehicles(stock.vehicles ?? []);
          if (stock.contactPhone) setContactPhone(stock.contactPhone);
          const initialVehicle =
            stock.vehicles?.find((item) => item.id === params.vehicleId) ?? stock.vehicles?.[0];
          if (initialVehicle) {
            setSelectedId(initialVehicle.id);
            if (initialVehicle.photoUris?.length) {
              setPhotos(initialVehicle.photoUris.slice(0, 3));
            }
          }
        }
        if (storyRaw) {
          const settings = JSON.parse(storyRaw) as StorySettings;
          if (settings.brand) setBrand(settings.brand);
          if (settings.contactPhone) setContactPhone(settings.contactPhone);
          if (settings.logoUri) setLogoUri(settings.logoUri);
          if (settings.template && ['dark','light','blue'].includes(settings.template)) setTemplate(settings.template);
        }
      })
      .catch(() => { ok = false; setMessage('Não consegui ler os dados salvos. Nada foi alterado.'); })
      .finally(() => { if (ok) setLoaded(true); });
  }, [params.vehicleId]));

  useEffect(() => {
    if (!loaded) return;
    const settings: StorySettings = { brand, contactPhone, logoUri, template };
    AsyncStorage.setItem(STORY_STORAGE_KEY, JSON.stringify(settings)).catch(() => undefined);
  }, [loaded, brand, contactPhone, logoUri, template]);

  const vehicle = useMemo(
    () => vehicles.find((item) => item.id === selectedId) ?? vehicles[0],
    [vehicles, selectedId],
  );
  const content = vehicle
    ? buildStoryCard(vehicle, { brand, contactPhone })
    : undefined;
  const colors = TEMPLATES[template];

  async function pickPhotos() {
    try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage('Permita o acesso às fotos para montar o Story.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 3,
      quality: 0.92,
    });
    if (!result.canceled) {
      setPhotos(result.assets.slice(0, 3).map((asset) => asset.uri));
      setMessage(`${Math.min(result.assets.length, 3)} foto(s) adicionada(s).`);
    }
    } catch { setMessage('Não consegui abrir suas fotos agora.'); }
  }

  async function pickLogo() {
    try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage('Permita o acesso às fotos para escolher a logo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.92,
    });
    if (!result.canceled && result.assets[0]) {
      setLogoUri(result.assets[0].uri);
      setMessage('Logo adicionada.');
    }
    } catch { setMessage('Não consegui abrir suas fotos agora.'); }
  }

  async function shareStory() {
    if (!vehicle || !shotRef.current) return;
    setSharing(true);
    try {
      const uri = await shotRef.current.capture?.();
      if (!uri) throw new Error('capture failed');
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: `Story ${vehicle.make} ${vehicle.model}`,
          UTI: 'public.png',
        });
        setMessage('Story gerado em PNG 1080 × 1920.');
      } else {
        setMessage('Compartilhamento de imagem não disponível neste aparelho.');
      }
    } catch {
      setMessage('Não consegui gerar a imagem. Tente novamente.');
    } finally {
      setSharing(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>GERADOR DE STORY</Text>
      <Text style={styles.title}>Arte pronta pra vender</Text>
      <Text style={styles.subtitle}>
        Foto, logo, contato, FIPE e preço em imagem vertical 1080 × 1920, gerada no
        aparelho e sem custo.
      </Text>

      
      {loaded && vehicles.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Nenhum veículo no estoque</Text>
          <Text style={styles.help}>Cadastre um veículo primeiro para gerar o Story dele.</Text>
          <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={() => router.push('/stock')}>
            <Text style={styles.primaryButtonText}>Ir para o estoque</Text>
          </Pressable>
        </View>
      ) : null}

      {vehicles.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>1. Escolha o veículo</Text>
          <View style={styles.chips}>
            {vehicles.map((item) => (
              <Pressable accessibilityRole="button"
                key={item.id}
                style={[styles.chip, vehicle?.id === item.id && styles.chipActive]}
                onPress={() => { setSelectedId(item.id); setPhotos(item.photoUris?.slice(0, 3) ?? []); }}
              >
                <Text style={[styles.chipText, vehicle?.id === item.id && styles.chipTextActive]}>
                  {item.make} {item.model} {item.modelYear}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.cardTitle}>2. Fotos e marca</Text>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" style={[styles.secondaryButton, styles.half]} onPress={pickPhotos}>
              <Text style={styles.secondaryButtonText}>
                {photos.length ? `Trocar fotos (${photos.length})` : 'Adicionar até 3 fotos'}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[styles.secondaryButton, styles.half]} onPress={pickLogo}>
              <Text style={styles.secondaryButtonText}>{logoUri ? 'Trocar logo' : 'Adicionar logo'}</Text>
            </Pressable>
          </View>
          {photos.length ? (
            <Pressable accessibilityRole="button" style={styles.textButton} onPress={() => setPhotos([])}>
              <Text style={styles.textButtonText}>Remover fotos</Text>
            </Pressable>
          ) : null}

          <Text style={styles.label}>Nome da loja / marca</Text>
          <TextInput style={styles.input} value={brand} onChangeText={setBrand} placeholder="Sua loja" />
          <Text style={styles.label}>Contato para propostas</Text>
          <TextInput
            style={styles.input}
            value={contactPhone}
            onChangeText={setContactPhone}
            keyboardType="phone-pad"
            placeholder="(11) 99999-9999"
          />

          <Text style={styles.label}>Modelo</Text>
          <View style={styles.chips}>
            {(Object.keys(TEMPLATES) as TemplateId[]).map((item) => (
              <Pressable accessibilityRole="button"
                key={item}
                style={[styles.chip, template === item && styles.chipActive]}
                onPress={() => setTemplate(item)}
              >
                <Text style={[styles.chipText, template === item && styles.chipTextActive]}>
                  {TEMPLATES[item].label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {vehicle && content ? (
        <>
          <Text style={styles.previewTitle}>3. Confira e compartilhe</Text>
          <ViewShot
            ref={shotRef}
            options={{ format: 'png', quality: 1, width: 1080, height: 1920 }}
            style={styles.shot}
          >
            <View style={[styles.story, { backgroundColor: colors.background }]}>
              <View style={styles.photoArea}>
                {photos.length === 0 ? (
                  <View style={styles.photoPlaceholder}>
                    <Text style={styles.photoPlaceholderText}>ADICIONE AS FOTOS DO VEÍCULO</Text>
                  </View>
                ) : photos.length === 1 ? (
                  <Image source={{ uri: photos[0] }} style={styles.photoFill} resizeMode="cover" />
                ) : photos.length === 2 ? (
                  <>
                    <Image source={{ uri: photos[0] }} style={styles.photoHalf} resizeMode="cover" />
                    <Image source={{ uri: photos[1] }} style={styles.photoHalf} resizeMode="cover" />
                  </>
                ) : (
                  <>
                    <Image source={{ uri: photos[0] }} style={styles.photoTop} resizeMode="cover" />
                    <View style={styles.photoRow}>
                      <Image source={{ uri: photos[1] }} style={styles.photoRowItem} resizeMode="cover" />
                      <Image source={{ uri: photos[2] }} style={styles.photoRowItem} resizeMode="cover" />
                    </View>
                  </>
                )}
                <View style={styles.logoBadge}>
                  {logoUri ? (
                    <Image source={{ uri: logoUri }} style={styles.logoImage} resizeMode="cover" />
                  ) : (
                    <Text style={styles.logoInitials}>{content.brandInitials}</Text>
                  )}
                </View>
              </View>

              <View style={styles.storyBody}>
                <Text style={[styles.storyBrand, { color: colors.accent }]}>
                  {content.brand.toUpperCase()}
                </Text>
                <Text style={[styles.storyTitle, { color: colors.text }]} numberOfLines={3}>
                  {content.title}
                </Text>
                {content.details.length ? (
                  <View style={styles.detailRow}>
                    {content.details.map((detail) => (
                      <View key={detail} style={[styles.detailPill, { backgroundColor: colors.panel }]}>
                        <Text style={[styles.detailText, { color: colors.muted }]}>{detail}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {content.notes ? (
                  <Text style={[styles.storyNotes, { color: colors.muted }]} numberOfLines={2}>
                    {content.notes}
                  </Text>
                ) : null}

                <View style={[styles.pricePanel, { backgroundColor: colors.panel }]}>
                  {content.fipeLabel ? (
                    <Text style={[styles.fipe, { color: colors.muted }]}>{content.fipeLabel}</Text>
                  ) : null}
                  <Text style={[styles.price, { color: colors.price }]}>{content.priceLabel}</Text>
                  {content.discountLabel ? (
                    <View style={styles.discountBadge}>
                      <Text style={styles.discountText}>{content.discountLabel}</Text>
                    </View>
                  ) : null}
                </View>

                {content.contactLabel ? (
                  <Text style={[styles.contact, { color: colors.text }]}>{content.contactLabel}</Text>
                ) : null}
              </View>
            </View>
          </ViewShot>

          <Pressable accessibilityRole="button"
            style={[styles.shareButton, sharing && styles.disabledButton]}
            onPress={shareStory}
            disabled={sharing}
          >
            <Text style={styles.primaryButtonText}>
              {sharing ? 'Gerando imagem...' : 'Compartilhar Story'}
            </Text>
          </Pressable>
          <Text style={styles.help}>
            A imagem sai em PNG 1080 × 1920 para Instagram Stories, Status do WhatsApp ou
            onde você escolher no compartilhamento.
          </Text>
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
  content: { padding: 20, paddingBottom: 120 },
  eyebrow: { color: '#0B63E5', fontWeight: '800', letterSpacing: 1 },
  title: { color: '#0B1B2E', fontSize: 30, fontWeight: '900', marginTop: 6 },
  subtitle: { color: '#5D7288', fontSize: 16, lineHeight: 23, marginTop: 8, marginBottom: 16 },
  message: {
    backgroundColor: '#DBEAFE',
    color: '#1E3A8A',
    padding: 12,
    borderRadius: 26,
    marginBottom: 16,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#DCE6F1',
  },
  cardTitle: { color: '#0B1B2E', fontSize: 20, fontWeight: '900', marginTop: 14, marginBottom: 10 },
  label: { color: '#334E68', fontWeight: '800', marginTop: 14, marginBottom: 6 },
  help: { color: '#5D7288', lineHeight: 20, marginTop: 10 },
  input: {
    backgroundColor: '#F7FAFD',
    borderWidth: 1,
    borderColor: '#CFDEEC',
    borderRadius: 26,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: '#0B1B2E',
    fontSize: 16,
  },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#CFDEEC',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#F4F8FC',
  },
  chipActive: { backgroundColor: '#0B63E5', borderColor: '#0B63E5' },
  chipText: { color: '#334E68', fontWeight: '800' },
  chipTextActive: { color: '#FFFFFF' },
  primaryButton: {
    backgroundColor: '#0B63E5',
    borderRadius: 999,
    padding: 15,
    alignItems: 'center',
    marginTop: 16,
  },
  shareButton: {
    backgroundColor: '#E11D48',
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  disabledButton: { opacity: 0.6 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#CFDEEC',
    borderRadius: 20,
    padding: 13,
    alignItems: 'center',
    backgroundColor: '#F4F8FC',
  },
  secondaryButtonText: { color: '#0B1B2E', fontWeight: '900', textAlign: 'center' },
  textButton: { alignItems: 'center', padding: 10 },
  textButtonText: { color: '#C81E3A', fontWeight: '800' },
  previewTitle: { color: '#0B1B2E', fontSize: 20, fontWeight: '900', marginBottom: 12 },
  shot: { width: '100%', maxWidth: 420, alignSelf: 'center', borderRadius: 24, overflow: 'hidden' },
  story: { width: '100%', aspectRatio: 9 / 16, overflow: 'hidden' },
  photoArea: { height: '46%', position: 'relative', backgroundColor: '#27272A' },
  photoPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  photoPlaceholderText: { color: '#A1A1AA', fontWeight: '900', letterSpacing: 1, textAlign: 'center' },
  photoFill: { width: '100%', height: '100%' },
  photoHalf: { width: '100%', height: '50%' },
  photoTop: { width: '100%', height: '62%' },
  photoRow: { flexDirection: 'row', height: '38%' },
  photoRowItem: { width: '50%', height: '100%' },
  logoBadge: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: { width: '100%', height: '100%' },
  logoInitials: { color: '#0F172A', fontSize: 24, fontWeight: '900' },
  storyBody: { flex: 1, padding: 24 },
  storyBrand: { fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  storyTitle: { fontSize: 31, lineHeight: 36, fontWeight: '900', marginTop: 8 },
  detailRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  detailPill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  detailText: { fontWeight: '800' },
  storyNotes: { fontSize: 15, lineHeight: 21, marginTop: 14 },
  pricePanel: { borderRadius: 26, padding: 18, marginTop: 20, alignItems: 'center' },
  fipe: { fontSize: 16, fontWeight: '800', textDecorationLine: 'line-through' },
  price: { fontSize: 36, fontWeight: '900', marginTop: 4, textAlign: 'center' },
  discountBadge: { backgroundColor: '#E11D48', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, marginTop: 12 },
  discountText: { color: '#FFFFFF', fontWeight: '900' },
  contact: { fontSize: 18, fontWeight: '900', textAlign: 'center', marginTop: 20 },
});
