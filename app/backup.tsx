import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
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

  useEffect(() => {
    loadCounts().catch(() => setMessage('Não consegui ler os dados deste aparelho.'));
  }, []);

  async function exportBackup() {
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
    setBackupText(text);
    await Share.share({ title: 'Backup único InvestigaCar', message: text });
    setMessage('Backup único gerado. Guarde esse arquivo/texto fora do celular.');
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
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>BACKUP ÚNICO</Text>
      <Text style={styles.title}>Não perca sua operação</Text>
      <Text style={styles.subtitle}>
        Um arquivo com estoque, faixas de preço, leads, histórico, marca, logo e contato.
        Guarde fora do celular.
      </Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}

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
        <Pressable style={styles.primaryButton} onPress={exportBackup}>
          <Text style={styles.primaryButtonText}>Exportar backup único</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Restaurar</Text>
        <Text style={styles.help}>
          Cole o backup único. A importação substitui estoque, leads e configurações atuais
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
        <Pressable style={styles.secondaryButton} onPress={importBackup}>
          <Text style={styles.secondaryButtonText}>
            {confirmImport ? 'Confirmar restauração' : 'Validar e importar'}
          </Text>
        </Pressable>
      </View>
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
  cardTitle: { color: '#0F172A', fontSize: 21, fontWeight: '900', marginBottom: 8 },
  help: { color: '#475569', lineHeight: 21, marginTop: 4 },
  warning: { color: '#92400E', backgroundColor: '#FEF3C7', borderRadius: 12, padding: 12, lineHeight: 20, marginTop: 14 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, color: '#0F172A', fontSize: 14, marginTop: 12 },
  backupInput: { minHeight: 160, textAlignVertical: 'top' },
  primaryButton: { backgroundColor: '#2563EB', borderRadius: 14, padding: 15, alignItems: 'center', marginTop: 16 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  secondaryButton: { borderWidth: 1, borderColor: '#2563EB', borderRadius: 14, padding: 13, alignItems: 'center', marginTop: 12, backgroundColor: '#EFF6FF' },
  secondaryButtonText: { color: '#1D4ED8', fontWeight: '900' },
});
