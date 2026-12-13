import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useState } from 'react';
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
  parseUnifiedBackup,
  serializeUnifiedBackup,
} from '../src/domain/backup/unified-backup';
import type { Lead } from '../src/domain/crm/leads';
import {
  DEFAULT_PRICING_BAND_PERCENTS,
  type PricingBandPercents,
  type StockVehicle,
} from '../src/domain/inventory/vehicle-stock';

const STOCK_KEY = 'investigacar.stock.v1';
const LEADS_KEY = 'investigacar.leads.v1';
const STORY_KEY = 'investigacar.story.v1';

interface Counts {
  vehicles: number;
  leads: number;
  photos: number;
}

export default function BackupScreen() {
  const [counts, setCounts] = useState<Counts>({ vehicles: 0, leads: 0, photos: 0 });
  const [backupText, setBackupText] = useState('');
  const [message, setMessage] = useState('');
  const [confirmImport, setConfirmImport] = useState(false);

  async function loadCounts() {
    const [stockRaw, leadsRaw] = await Promise.all([
      AsyncStorage.getItem(STOCK_KEY),
      AsyncStorage.getItem(LEADS_KEY),
    ]);
    const vehicles = stockRaw
      ? ((JSON.parse(stockRaw) as { vehicles?: StockVehicle[] }).vehicles ?? [])
      : [];
    const leads = leadsRaw
      ? ((JSON.parse(leadsRaw) as { leads?: Lead[] }).leads ?? [])
      : [];
    setCounts({
      vehicles: vehicles.length,
      leads: leads.length,
      photos: vehicles.reduce((sum, vehicle) => sum + (vehicle.photoUris?.length ?? 0), 0),
    });
  }

  useFocusEffect(useCallback(() => {
    loadCounts().catch(() => setMessage('Não consegui ler os dados deste aparelho.'));
  }, []));

  async function buildBackupText(): Promise<string> {
    const [stockRaw, leadsRaw, storyRaw] = await Promise.all([
      AsyncStorage.getItem(STOCK_KEY),
      AsyncStorage.getItem(LEADS_KEY),
      AsyncStorage.getItem(STORY_KEY),
    ]);
    const stock = stockRaw
      ? (JSON.parse(stockRaw) as {
          vehicles?: StockVehicle[];
          pricingBandPercents?: PricingBandPercents;
          contactPhone?: string;
        })
      : {};
    const leads = leadsRaw
      ? ((JSON.parse(leadsRaw) as { leads?: Lead[] }).leads ?? [])
      : [];
    const story = storyRaw
      ? (JSON.parse(storyRaw) as {
          brand?: string;
          contactPhone?: string;
          logoUri?: string;
          template?: string;
        })
      : {};
    const text = serializeUnifiedBackup({
      exportedAt: new Date().toISOString(),
      stock: {
        vehicles: stock.vehicles ?? [],
        pricingBandPercents: stock.pricingBandPercents ?? DEFAULT_PRICING_BAND_PERCENTS,
        contactPhone: stock.contactPhone ?? '',
      },
      leads,
      story: {
        brand: story.brand ?? 'InvestigaCar',
        contactPhone: story.contactPhone ?? stock.contactPhone ?? '',
        logoUri: story.logoUri,
        template: story.template ?? 'dark',
      },
    });
    return text;
  }

  async function exportBackup() {
    try {
      const text = await buildBackupText();
      setBackupText(text);
      await Share.share({ title: 'Backup único InvestigaCar', message: text });
      setMessage('Backup único gerado. Guarde fora do celular.');
    } catch { setMessage('Não consegui gerar o backup agora.'); }
  }

  async function exportBackupFile() {
    try {
      const text = await buildBackupText();
      setBackupText(text);
      const uri = `${FileSystem.cacheDirectory}investigacar-backup.json`;
      await FileSystem.writeAsStringAsync(uri, text);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Backup único InvestigaCar', UTI: 'public.json' });
        setMessage('Arquivo investigacar-backup.json gerado. Guarde fora do celular.');
      } else {
        setMessage('Compartilhamento de arquivo não disponível; use o backup em texto.');
      }
    } catch { setMessage('Não consegui gerar o arquivo de backup.'); }
  }

  async function importBackupFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.[0]) return;
      const text = await FileSystem.readAsStringAsync(result.assets[0].uri);
      const backup = parseUnifiedBackup(text);
      setBackupText(text);
      setConfirmImport(true);
      setMessage(`Arquivo válido: ${backup.stock.vehicles.length} veículo(s) e ${backup.leads.length} lead(s). Toque em Confirmar restauração para substituir os dados atuais.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não consegui ler esse arquivo de backup.');
    }
  }

  async function importBackup() {
    try {
      const backup = parseUnifiedBackup(backupText);
      if (!confirmImport) {
        setConfirmImport(true);
        setMessage(
          `Backup válido: ${backup.stock.vehicles.length} veículo(s) e ${backup.leads.length} lead(s). Toque de novo para substituir os dados atuais.`,
        );
        return;
      }
      await Promise.all([
        AsyncStorage.setItem(STOCK_KEY, JSON.stringify(backup.stock)),
        AsyncStorage.setItem(LEADS_KEY, JSON.stringify({ leads: backup.leads })),
        AsyncStorage.setItem(STORY_KEY, JSON.stringify(backup.story)),
      ]);
      setConfirmImport(false);
      await loadCounts();
      setMessage('Backup restaurado neste aparelho.');
    } catch (error) {
      setConfirmImport(false);
      setMessage(error instanceof Error ? error.message : 'Não consegui importar o backup.');
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>BACKUP ÚNICO</Text>
      <Text style={styles.title}>Não perca sua operação</Text>
      <Text style={styles.subtitle}>
        Um arquivo com estoque, faixas de preço, leads, histórico, marca, logo e contato.
        Guarde fora do celular.
      </Text>
      
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Neste aparelho</Text>
        <Text style={styles.help}>{counts.vehicles} veículo(s) no estoque</Text>
        <Text style={styles.help}>{counts.leads} lead(s) no funil</Text>
        <Text style={styles.help}>{counts.photos} foto(s) vinculadas a veículos</Text>
        <Text style={styles.warning}>
          Atenção: o backup guarda os dados e os caminhos das fotos. Ao trocar de aparelho,
          as fotos originais precisam existir na galeria/nuvem; o texto do backup sozinho
          não carrega os arquivos de imagem.
        </Text>
        <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={exportBackupFile}>
          <Text style={styles.primaryButtonText}>Exportar arquivo .json</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={exportBackup}>
          <Text style={styles.secondaryButtonText}>Exportar como texto</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Restaurar</Text>
        <Text style={styles.help}>
          Importe o arquivo .json ou cole o texto. A importação substitui estoque, leads e configurações atuais
          deste aparelho, por isso pede confirmação.
        </Text>
        <TextInput
          style={[styles.input, styles.backupInput]}
          value={backupText}
          onChangeText={(value) => {
            setBackupText(value);
            setConfirmImport(false);
          }}
          placeholder="Cole o backup único aqui"
          multiline
        />
        <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={importBackupFile}>
          <Text style={styles.secondaryButtonText}>Importar arquivo .json</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={importBackup}>
          <Text style={styles.secondaryButtonText}>
            {confirmImport ? 'Confirmar restauração' : 'Validar e importar'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
    <FeedbackToast message={message} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#080D16' },
  content: { padding: 20, paddingBottom: 112 },
  eyebrow: { color: '#B7F34A', fontWeight: '800', letterSpacing: 1 },
  title: { color: '#F4F7FB', fontSize: 30, fontWeight: '900', marginTop: 6 },
  subtitle: { color: '#8FA3B8', fontSize: 16, lineHeight: 23, marginTop: 8, marginBottom: 16 },
  message: { backgroundColor: '#1E3A24', color: '#D9F99D', padding: 12, borderRadius: 12, marginBottom: 16, fontWeight: '700' },
  card: { backgroundColor: '#101927', borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: '#24344A' },
  cardTitle: { color: '#F4F7FB', fontSize: 21, fontWeight: '900', marginBottom: 8 },
  help: { color: '#8FA3B8', lineHeight: 21, marginTop: 4 },
  warning: { color: '#FCD34D', backgroundColor: '#2A2110', borderRadius: 12, padding: 12, lineHeight: 20, marginTop: 14 },
  input: { backgroundColor: '#0C1422', borderWidth: 1, borderColor: '#2B3D55', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, color: '#F4F7FB', fontSize: 14, marginTop: 12 },
  backupInput: { minHeight: 160, textAlignVertical: 'top' },
  primaryButton: { backgroundColor: '#B7F34A', borderRadius: 14, padding: 15, alignItems: 'center', marginTop: 16 },
  primaryButtonText: { color: '#0B1206', fontWeight: '900', fontSize: 16 },
  secondaryButton: { borderWidth: 1, borderColor: '#B7F34A', borderRadius: 14, padding: 13, alignItems: 'center', marginTop: 12, backgroundColor: '#101E33' },
  secondaryButtonText: { color: '#B7F34A', fontWeight: '900' },
});
