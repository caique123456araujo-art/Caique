import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Linking,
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
  addDaysToDateString,
  appendLeadHistory,
  buildWhatsAppLink,
  toLocalDateString,
  type Lead,
} from '../src/domain/crm/leads';
import type { StockVehicle } from '../src/domain/inventory/vehicle-stock';
import { parseBrazilianNumber } from '../src/domain/numbers/parse-brazilian-number';
import {
  buildProposalMessage,
  calculateProposal,
  type ProposalInput,
} from '../src/domain/sales/proposal';

const STOCK_STORAGE_KEY = 'investigacar.stock.v1';
const LEADS_STORAGE_KEY = 'investigacar.leads.v1';
const STORY_STORAGE_KEY = 'investigacar.story.v1';
const INSTALLMENT_OPTIONS = [12, 24, 36, 48, 60];

function money(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
  });
}

function numberOrZero(value: string): number {
  if (!value.trim()) return 0;
  try { const n = parseBrazilianNumber(value); return Number.isFinite(n) ? n : 0; } catch { return 0; }
}

export default function ProposalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ vehicleId?: string; leadId?: string }>();
  const [loaded, setLoaded] = useState(false);
  const [vehicles, setVehicles] = useState<StockVehicle[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [vehicleId, setVehicleId] = useState<string | undefined>(params.vehicleId);
  const [leadId, setLeadId] = useState<string | undefined>(params.leadId);
  const [clientName, setClientName] = useState('');
  const [price, setPrice] = useState('');
  const [downPayment, setDownPayment] = useState('');
  const [tradeInLabel, setTradeInLabel] = useState('');
  const [tradeInValue, setTradeInValue] = useState('');
  const [installments, setInstallments] = useState('48');
  const [monthlyRate, setMonthlyRate] = useState('1,99');
  const [validityDays, setValidityDays] = useState('3');
  const [brand, setBrand] = useState('InvestigaCar');
  const [contactPhone, setContactPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');

  useFocusEffect(useCallback(() => {
    Promise.all([
      AsyncStorage.getItem(STOCK_STORAGE_KEY),
      AsyncStorage.getItem(LEADS_STORAGE_KEY),
      AsyncStorage.getItem(STORY_STORAGE_KEY),
    ])
      .then(([stockRaw, leadsRaw, storyRaw]) => {
        let loadedVehicles: StockVehicle[] = [];
        let loadedLeads: Lead[] = [];
        if (stockRaw) {
          const stock = JSON.parse(stockRaw) as {
            vehicles?: StockVehicle[];
            contactPhone?: string;
          };
          loadedVehicles = stock.vehicles ?? [];
          setVehicles(loadedVehicles);
          if (stock.contactPhone) setContactPhone(stock.contactPhone);
        }
        if (leadsRaw) {
          loadedLeads = (JSON.parse(leadsRaw) as { leads?: Lead[] }).leads ?? [];
          setLeads(loadedLeads);
        }
        if (storyRaw) {
          const story = JSON.parse(storyRaw) as { brand?: string; contactPhone?: string };
          if (story.brand) setBrand(story.brand);
          if (story.contactPhone) setContactPhone(story.contactPhone);
        }
        const initialVehicle =
          loadedVehicles.find((vehicle) => vehicle.id === params.vehicleId) ??
          loadedVehicles.find(
            (vehicle) =>
              vehicle.id ===
              loadedLeads.find((lead) => lead.id === params.leadId)?.vehicleId,
          ) ??
          loadedVehicles[0];
        if (initialVehicle) {
          setVehicleId(initialVehicle.id);
          setPrice(String(initialVehicle.askingPrice));
        }
        const initialLead = loadedLeads.find((lead) => lead.id === params.leadId);
        if (initialLead) setClientName(initialLead.name);
      })
      .catch(() => setMessage('Não consegui ler os dados salvos neste aparelho.'))
      .finally(() => setLoaded(true));
  }, [params.vehicleId, params.leadId]));

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.getItem(STORY_STORAGE_KEY)
      .then((raw) => {
        const prev = raw ? JSON.parse(raw) : {};
        return AsyncStorage.setItem(STORY_STORAGE_KEY, JSON.stringify({ ...prev, brand, contactPhone }));
      })
      .catch(() => undefined);
  }, [loaded, brand, contactPhone]);

  const vehicle = vehicles.find((item) => item.id === vehicleId);
  const lead = leads.find((item) => item.id === leadId);

  const proposal = useMemo(() => {
    if (!vehicle) return undefined;
    try {
      const input: ProposalInput = {
        vehicleLabel: `${vehicle.make} ${vehicle.model} ${vehicle.modelYear}`,
        clientName,
        price: numberOrZero(price),
        downPayment: numberOrZero(downPayment),
        tradeInLabel,
        tradeInValue: numberOrZero(tradeInValue),
        installments: Math.round(numberOrZero(installments)),
        monthlyRatePercent: numberOrZero(monthlyRate),
        validityDays: Math.round(numberOrZero(validityDays)),
        brand,
        contactPhone,
        notes,
      };
      const calculation = calculateProposal(input);
      return { input, calculation, text: buildProposalMessage(input, calculation) };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'Confira os valores da proposta.',
      };
    }
  }, [
    vehicle,
    clientName,
    price,
    downPayment,
    tradeInLabel,
    tradeInValue,
    installments,
    monthlyRate,
    validityDays,
    brand,
    contactPhone,
    notes,
  ]);

  function selectVehicle(selected: StockVehicle) {
    setVehicleId(selected.id);
    setPrice(String(selected.askingPrice));
  }

  function selectLead(selected?: Lead) {
    setLeadId(selected?.id);
    setClientName(selected?.name ?? '');
    if (selected?.vehicleId) {
      const linkedVehicle = vehicles.find((item) => item.id === selected.vehicleId);
      if (linkedVehicle) selectVehicle(linkedVehicle);
    }
  }

  async function shareProposal() {
    if (!proposal || 'error' in proposal) {
      setMessage(proposal && 'error' in proposal ? (proposal.error ?? 'Confira os valores da proposta.') : 'Selecione um veículo.');
      return;
    }
    try { await Share.share({ title: 'Proposta de veículo', message: proposal.text }); } catch { setMessage('Não consegui abrir o compartilhamento neste aparelho.'); }
  }

  async function sendToLeadWhatsApp() {
    if (!lead || !proposal || 'error' in proposal) {
      setMessage('Selecione um lead com telefone e confira a proposta.');
      return;
    }
    const link = buildWhatsAppLink(lead, proposal.text);
    if (!link) {
      setMessage('Esse lead não tem telefone válido para WhatsApp.');
      return;
    }
    try { await Linking.openURL(link); } catch { setMessage('Não consegui abrir o WhatsApp neste aparelho.'); }
  }

  async function registerInLead() {
    if (!lead || !proposal || 'error' in proposal) {
      setMessage('Selecione um lead para registrar a proposta.');
      return;
    }
    const today = toLocalDateString(new Date());
    const summary = `Proposta ${proposal.input.vehicleLabel}: ${money(proposal.input.price)}, ${proposal.input.installments}x de ${money(proposal.calculation.monthlyPayment)}.`;
    const updatedLeads = leads.map((item) =>
      item.id === lead.id
        ? appendLeadHistory(
            {
              ...item,
              stage: 'proposal' as const,
              nextAction: 'Acompanhar proposta enviada',
              nextFollowUpDate: addDaysToDateString(today, 2),
              notificationId: undefined,
              notes: [item.notes, summary].filter(Boolean).join('\n'),
            },
            'proposal',
            summary,
          )
        : item,
    );
    try {
      await AsyncStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify({ leads: updatedLeads }));
      setLeads(updatedLeads);
      setMessage('Proposta registrada no lead, com follow-up em 2 dias.');
    } catch { setMessage('Não consegui salvar a proposta no lead.'); }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>PROPOSTA</Text>
      <Text style={styles.title}>Proposta pronta pra enviar</Text>
      <Text style={styles.subtitle}>
        Entrada, troca e parcelas estimadas com taxa editável. Simulação transparente,
        gerada no aparelho e sem custo.
      </Text>

      
      {loaded && vehicles.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Estoque vazio</Text>
          <Text style={styles.help}>Cadastre um veículo no estoque para montar a proposta.</Text>
          <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={() => router.push('/stock')}>
            <Text style={styles.primaryButtonText}>Ir para o estoque</Text>
          </Pressable>
        </View>
      ) : null}

      {vehicles.length > 0 ? (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>1. Veículo e cliente</Text>
            <Text style={styles.label}>Veículo</Text>
            <View style={styles.chips}>
              {vehicles.map((item) => (
                <Pressable accessibilityRole="button"
                  key={item.id}
                  style={[styles.chip, vehicleId === item.id && styles.chipActive]}
                  onPress={() => selectVehicle(item)}
                >
                  <Text style={[styles.chipText, vehicleId === item.id && styles.chipTextActive]}>
                    {item.make} {item.model} {item.modelYear}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Lead (opcional)</Text>
            <View style={styles.chips}>
              <Pressable accessibilityRole="button" style={[styles.chip, !leadId && styles.chipActive]} onPress={() => selectLead(undefined)}>
                <Text style={[styles.chipText, !leadId && styles.chipTextActive]}>Sem lead</Text>
              </Pressable>
              {leads.map((item) => (
                <Pressable accessibilityRole="button"
                  key={item.id}
                  style={[styles.chip, leadId === item.id && styles.chipActive]}
                  onPress={() => selectLead(item)}
                >
                  <Text style={[styles.chipText, leadId === item.id && styles.chipTextActive]}>{item.name}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Nome do cliente</Text>
            <TextInput style={styles.input} value={clientName} onChangeText={setClientName} placeholder="Nome do interessado" />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>2. Valores</Text>
            <View style={styles.row}>
              <View style={styles.half}>
                <Text style={styles.label}>Valor do veículo (R$)</Text>
                <TextInput style={styles.input} value={price} onChangeText={setPrice} keyboardType="numeric" />
              </View>
              <View style={styles.half}>
                <Text style={styles.label}>Entrada (R$)</Text>
                <TextInput style={styles.input} value={downPayment} onChangeText={setDownPayment} keyboardType="numeric" placeholder="0" />
              </View>
            </View>
            <Text style={styles.label}>Entrada rápida</Text>
            <View style={styles.chips}>
              {[0, 20, 30, 50].map((pct) => (
                <Pressable accessibilityRole="button" key={pct} style={styles.chip} onPress={() => setDownPayment(String(Math.round(numberOrZero(price) * pct / 100)))}>
                  <Text style={styles.chipText}>{pct === 0 ? 'Sem entrada' : `${pct}%`}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.row}>
              <View style={styles.half}>
                <Text style={styles.label}>Veículo na troca</Text>
                <TextInput style={styles.input} value={tradeInLabel} onChangeText={setTradeInLabel} placeholder="Ex.: Gol 2018" />
              </View>
              <View style={styles.half}>
                <Text style={styles.label}>Valor da troca (R$)</Text>
                <TextInput style={styles.input} value={tradeInValue} onChangeText={setTradeInValue} keyboardType="numeric" placeholder="0" />
              </View>
            </View>

            <Text style={styles.label}>Parcelas</Text>
            <View style={styles.chips}>
              {INSTALLMENT_OPTIONS.map((option) => (
                <Pressable accessibilityRole="button"
                  key={option}
                  style={[styles.chip, installments === String(option) && styles.chipActive]}
                  onPress={() => setInstallments(String(option))}
                >
                  <Text style={[styles.chipText, installments === String(option) && styles.chipTextActive]}>{option}x</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.row}>
              <View style={styles.third}>
                <Text style={styles.label}>Parcelas</Text>
                <TextInput style={styles.input} value={installments} onChangeText={setInstallments} keyboardType="numeric" />
              </View>
              <View style={styles.third}>
                <Text style={styles.label}>Taxa % ao mês</Text>
                <TextInput style={styles.input} value={monthlyRate} onChangeText={setMonthlyRate} keyboardType="numeric" />
              </View>
              <View style={styles.third}>
                <Text style={styles.label}>Validade (dias)</Text>
                <TextInput style={styles.input} value={validityDays} onChangeText={setValidityDays} keyboardType="numeric" />
              </View>
            </View>

            <Text style={styles.label}>Validade rápida</Text>
            <View style={styles.chips}>
              {[1, 3, 7, 15].map((days) => (
                <Pressable accessibilityRole="button" key={days} style={[styles.chip, validityDays === String(days) && styles.chipActive]} onPress={() => setValidityDays(String(days))}>
                  <Text style={[styles.chipText, validityDays === String(days) && styles.chipTextActive]}>{days} dia{days > 1 ? 's' : ''}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Nome da loja / marca</Text>
            <TextInput style={styles.input} value={brand} onChangeText={setBrand} placeholder="Sua loja" />
            <Text style={styles.label}>Contato</Text>
            <TextInput style={styles.input} value={contactPhone} onChangeText={setContactPhone} keyboardType="phone-pad" placeholder="(11) 99999-9999" />
            <Text style={styles.label}>Observações</Text>
            <TextInput style={[styles.input, styles.multiline]} value={notes} onChangeText={setNotes} placeholder="IPVA pago, garantia, aceita troca..." multiline />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>3. Resultado</Text>
            {proposal && 'error' in proposal ? (
              <Text style={styles.error}>{proposal.error}</Text>
            ) : proposal ? (
              <>
                <View style={styles.stats}>
                  <Text style={styles.stat}>Saldo financiado: {money(proposal.calculation.financedAmount)}</Text>
                  <Text style={styles.bigStat}>
                    {proposal.input.installments}x de {money(proposal.calculation.monthlyPayment)}
                  </Text>
                  <Text style={styles.stat}>Juros estimados: {money(proposal.calculation.totalInterest)}</Text>
                  <Text style={styles.stat}>Custo total estimado: {money(proposal.calculation.totalCost)}</Text>
                </View>
                <Text selectable style={styles.preview}>{proposal.text}</Text>
              </>
            ) : null}

            <Pressable accessibilityRole="button" style={styles.shareButton} onPress={shareProposal}>
              <Text style={styles.primaryButtonText}>Compartilhar proposta</Text>
            </Pressable>
            {lead ? (
              <>
                <Pressable accessibilityRole="button" style={styles.whatsappButton} onPress={sendToLeadWhatsApp}>
                  <Text style={styles.primaryButtonText}>Enviar no WhatsApp do lead</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={registerInLead}>
                  <Text style={styles.secondaryButtonText}>Registrar proposta no lead</Text>
                </Pressable>
              </>
            ) : null}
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
  error: { backgroundColor: '#3B1720', color: '#C81E3A', padding: 12, borderRadius: 26, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 26, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: '#DCE6F1' },
  cardTitle: { color: '#0B1B2E', fontSize: 21, fontWeight: '900', marginBottom: 8 },
  label: { color: '#334E68', fontWeight: '800', marginTop: 14, marginBottom: 6 },
  help: { color: '#5D7288', lineHeight: 20, marginTop: 6 },
  input: { backgroundColor: '#F7FAFD', borderWidth: 1, borderColor: '#CFDEEC', borderRadius: 26, paddingHorizontal: 12, paddingVertical: 11, color: '#0B1B2E', fontSize: 16 },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  third: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#CFDEEC', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#FFFFFF' },
  chipActive: { backgroundColor: '#0B63E5', borderColor: '#0B63E5' },
  chipText: { color: '#334E68', fontWeight: '800' },
  chipTextActive: { color: '#FFFFFF' },
  stats: { backgroundColor: '#F7FAFD', borderRadius: 20, padding: 16, marginBottom: 14 },
  stat: { color: '#334E68', fontWeight: '800', marginVertical: 2 },
  bigStat: { color: '#16A34A', fontSize: 28, fontWeight: '900', marginVertical: 6 },
  preview: { backgroundColor: '#123524', color: '#147A32', borderRadius: 20, padding: 16, lineHeight: 22, fontSize: 15 },
  primaryButton: { backgroundColor: '#0B63E5', borderRadius: 999, padding: 15, alignItems: 'center', marginTop: 16 },
  shareButton: { backgroundColor: '#0B63E5', borderRadius: 20, padding: 15, alignItems: 'center', marginTop: 16 },
  whatsappButton: { backgroundColor: '#16A34A', borderRadius: 20, padding: 15, alignItems: 'center', marginTop: 10 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  secondaryButton: { borderWidth: 1, borderColor: '#0B63E5', borderRadius: 20, padding: 13, alignItems: 'center', marginTop: 10, backgroundColor: '#EAF3FF' },
  secondaryButtonText: { color: '#0B63E5', fontWeight: '900', textAlign: 'center' },
});
