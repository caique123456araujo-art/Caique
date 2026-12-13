import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as Notifications from 'expo-notifications';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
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
  filterLeads,
  followUpState,
  formatBrazilianDate,
  LEAD_STAGE_LABELS,
  normalizeBrazilianPhone,
  parseBrazilianDate,
  parseLeadText,
  sortLeadsByUrgency,
  summarizeLeads,
  toLocalDateString,
  type Lead,
  type LeadStage,
} from '../src/domain/crm/leads';
import type { StockVehicle } from '../src/domain/inventory/vehicle-stock';

const STOCK_STORAGE_KEY = 'investigacar.stock.v1';
const LEADS_STORAGE_KEY = 'investigacar.leads.v1';
const STAGES = Object.keys(LEAD_STAGE_LABELS) as LeadStage[];
const SOURCES = ['WhatsApp', 'Instagram', 'Portal', 'Indicação', 'Loja'];

const FOLLOW_UP_LABELS = {
  overdue: 'Follow-up vencido',
  today: 'Follow-up hoje',
  upcoming: 'Follow-up agendado',
  none: 'Sem follow-up',
  closed: 'Encerrado',
} as const;

async function scheduleFollowUpNotification(lead: Lead): Promise<string | undefined> {
  if (lead.notificationId) {
    await Notifications.cancelScheduledNotificationAsync(lead.notificationId).catch(() => undefined);
  }
  if (!lead.nextFollowUpDate || lead.stage === 'won' || lead.stage === 'lost') return undefined;
  const [year, month, day] = lead.nextFollowUpDate.split('-').map(Number);
  const triggerDate = new Date(year, month - 1, day, 9, 0, 0);
  if (triggerDate.getTime() <= Date.now()) return undefined;
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return undefined;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('follow-ups', {
      name: 'Follow-ups',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  return Notifications.scheduleNotificationAsync({
    content: {
      title: `Follow-up: ${lead.name}`,
      body: lead.nextAction || lead.vehicleLabel || 'Retomar conversa com o lead.',
      data: { leadId: lead.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      channelId: 'follow-ups',
    },
  });
}

export default function LeadsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [showForm, setShowForm] = useState(Boolean(params.vehicleId));
  const scrollRef = useRef<ScrollView>(null);
  const [vehicles, setVehicles] = useState<StockVehicle[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleId, setVehicleId] = useState<string | undefined>(params.vehicleId);
  const [stage, setStage] = useState<LeadStage>('new');
  const [source, setSource] = useState('WhatsApp');
  const [nextAction, setNextAction] = useState('Chamar no WhatsApp');
  const [followUpDate, setFollowUpDate] = useState(formatBrazilianDate(toLocalDateString(new Date())));
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState<string | undefined>();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | undefined>();

  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<LeadStage | 'all' | 'open'>('open');
  const [message, setMessage] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        AsyncStorage.getItem(STOCK_STORAGE_KEY),
        AsyncStorage.getItem(LEADS_STORAGE_KEY),
      ])
        .then(([stockRaw, leadsRaw]) => {
          if (!active) return;
          if (stockRaw) {
            const stock = JSON.parse(stockRaw) as { vehicles?: StockVehicle[] };
            setVehicles(Array.isArray(stock.vehicles) ? stock.vehicles : []);
          }
          if (leadsRaw) {
            const stored = JSON.parse(leadsRaw) as { leads?: Lead[] };
            setLeads(Array.isArray(stored.leads) ? stored.leads : []);
            if (!stored.leads?.length) setShowForm(true);
          } else {
            setShowForm(true);
          }
          if (params.vehicleId) {
            setVehicleId(params.vehicleId);
            setShowForm(true);
          }
          setLoadError(false);
          setLoaded(true);
        })
        .catch(() => {
          if (!active) return;
          setLoadError(true);
          setMessage('Não consegui ler os leads salvos. Nada será apagado; reabra o app para tentar de novo.');
        });
      return () => { active = false; };
    }, [params.vehicleId]),
  );

  useEffect(() => {
    if (!loaded || loadError) return;
    AsyncStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify({ leads })).catch(() =>
      setMessage('Não consegui salvar neste aparelho. Exporte um backup.'),
    );
  }, [loaded, loadError, leads]);

  useEffect(() => {
    if (!loaded) return;
    const missing = leads.filter(
      (lead) => !lead.notificationId && lead.nextFollowUpDate && lead.stage !== 'won' && lead.stage !== 'lost',
    );
    if (missing.length === 0) return;
    let cancelled = false;
    Promise.all(
      missing.map(async (lead) => ({ id: lead.id, notificationId: await scheduleFollowUpNotification(lead) })),
    ).then((results) => {
      if (cancelled) return;
      const byId = new Map(results.map((item) => [item.id, item.notificationId]));
      setLeads((current) =>
        current.map((lead) =>
          byId.has(lead.id) ? { ...lead, notificationId: byId.get(lead.id) } : lead,
        ),
      );
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // Runs when the screen finishes loading; new saves schedule their own notification.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const summary = useMemo(() => summarizeLeads(leads), [leads]);
  const visibleLeads = useMemo(
    () => sortLeadsByUrgency(filterLeads(leads, query, stageFilter)),
    [leads, query, stageFilter],
  );

  function vehicleLabel(id?: string): string | undefined {
    const vehicle = vehicles.find((item) => item.id === id);
    return vehicle ? `${vehicle.make} ${vehicle.model} ${vehicle.modelYear}` : undefined;
  }

  function setQuickFollowUp(daysFromToday: number) {
    const date = addDaysToDateString(toLocalDateString(new Date()), daysFromToday);
    setFollowUpDate(formatBrazilianDate(date));
  }

  function clearForm() {
    setName('');
    setPhone('');
    setVehicleId(params.vehicleId);
    setStage('new');
    setSource('WhatsApp');
    setNextAction('Chamar no WhatsApp');
    setQuickFollowUp(0);
    setNotes('');
    setEditingId(undefined);
  }

  async function pasteLeadText() {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text.trim()) {
        setMessage('A área de transferência está vazia. Copie a conversa ou os dados do lead.');
        return;
      }
      const parsed = parseLeadText(text);
      if (parsed.name) setName(parsed.name);
      if (parsed.phone) setPhone(parsed.phone);
      if (parsed.vehicleHint) {
        const hint = parsed.vehicleHint.toLocaleLowerCase('pt-BR');
        const match = vehicles.find((vehicle) =>
          hint.includes(vehicle.make.toLocaleLowerCase('pt-BR')) ||
          hint.includes(vehicle.model.toLocaleLowerCase('pt-BR').split(' ')[0]),
        );
        if (match) setVehicleId(match.id);
        setNotes((current) => current || `Interesse citado: ${parsed.vehicleHint}`);
      }
      setMessage(parsed.name || parsed.phone ? 'Dados colados e preenchidos. Confira e salve.' : 'Colei o texto, mas não reconheci nome ou telefone.');
    } catch {
      setMessage('Não consegui acessar a área de transferência.');
    }
  }

  async function saveLead() {
    try {
      if (!name.trim()) throw new Error('Informe o nome do lead.');
      if (phone.trim() && !normalizeBrazilianPhone(phone)) {
        throw new Error('Telefone inválido. Use DDD + número.');
      }
      const parsedDate = followUpDate.trim() ? parseBrazilianDate(followUpDate) : undefined;
      if (followUpDate.trim() && !parsedDate) {
        throw new Error('Data de follow-up inválida. Use DD/MM/AAAA.');
      }
      const normalizedPhone = normalizeBrazilianPhone(phone);
      const duplicate = normalizedPhone
        ? leads.find((lead) => lead.id !== editingId && normalizeBrazilianPhone(lead.phone) === normalizedPhone)
        : undefined;
      if (duplicate) {
        throw new Error(`Já existe um lead com esse telefone: ${duplicate.name}. Edite o lead existente para não duplicar.`);
      }
      const now = new Date().toISOString();
      const existing = leads.find((lead) => lead.id === editingId);
      const lead: Lead = {
        id: existing?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: name.trim(),
        phone: phone.trim() || undefined,
        vehicleId,
        vehicleLabel: vehicleLabel(vehicleId) ?? existing?.vehicleLabel,
        stage,
        source: source.trim() || undefined,
        notes: notes.trim() || undefined,
        nextAction: nextAction.trim() || undefined,
        nextFollowUpDate: parsedDate,
        lastContactAt: existing?.lastContactAt,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      const withHistory = appendLeadHistory(
        { ...lead, history: existing?.history, notificationId: existing?.notificationId },
        existing ? 'note' : 'created',
        existing ? 'Lead atualizado.' : `Lead criado${lead.vehicleLabel ? ` para ${lead.vehicleLabel}` : ''}.`,
        now,
      );
      const notificationId = await scheduleFollowUpNotification(withHistory);
      const savedLead = { ...withHistory, notificationId };
      setLeads((current) =>
        existing ? current.map((item) => (item.id === savedLead.id ? savedLead : item)) : [savedLead, ...current],
      );
      clearForm();
      setShowForm(false);
      setMessage(
        parsedDate && parsedDate > toLocalDateString(new Date()) && !notificationId
          ? 'Lead salvo, mas a notificação não foi agendada. Confira a permissão de notificações.'
          : existing ? 'Lead atualizado.' : 'Lead salvo e follow-up agendado.',
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não consegui salvar o lead.');
    }
  }

  function editLead(lead: Lead) {
    setEditingId(lead.id);
    setName(lead.name);
    setPhone(lead.phone ?? '');
    setVehicleId(lead.vehicleId);
    setStage(lead.stage);
    setSource(lead.source ?? 'WhatsApp');
    setNextAction(lead.nextAction ?? '');
    setFollowUpDate(lead.nextFollowUpDate ? formatBrazilianDate(lead.nextFollowUpDate) : '');
    setNotes(lead.notes ?? '');
    setShowForm(true);
    setMessage(`Editando ${lead.name}. Altere e toque em salvar.`);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: true }));
  }

  async function updateLead(lead: Lead, changes: Partial<Lead>, historyText?: string) {
    const now = new Date().toISOString();
    let updated: Lead = { ...lead, ...changes, updatedAt: now };
    if (changes.stage && changes.stage !== lead.stage) {
      updated = appendLeadHistory(
        updated,
        'stage',
        `Etapa: ${LEAD_STAGE_LABELS[lead.stage]} → ${LEAD_STAGE_LABELS[changes.stage]}.`,
        now,
      );
    } else if (historyText) {
      updated = appendLeadHistory(updated, 'contact', historyText, now);
    }
    const notificationId = await scheduleFollowUpNotification(updated);
    updated = { ...updated, notificationId };
    setLeads((current) => current.map((item) => (item.id === lead.id ? updated : item)));
  }

  function markContacted(lead: Lead) {
    const today = toLocalDateString(new Date());
    updateLead(lead, {
      stage: lead.stage === 'new' ? 'contacted' : lead.stage,
      lastContactAt: new Date().toISOString(),
      nextFollowUpDate: addDaysToDateString(today, 2),
      nextAction: lead.nextAction || 'Retomar conversa',
    }, 'Contato registrado.');
    setMessage(`Contato registrado. Próximo follow-up em ${formatBrazilianDate(addDaysToDateString(today, 2))}.`);
  }

  async function openWhatsApp(lead: Lead) {
    const link = buildWhatsAppLink(lead);
    if (!link) {
      setMessage('Esse lead não tem telefone válido para WhatsApp.');
      return;
    }
    try { await Linking.openURL(link); } catch { setMessage('Não consegui abrir o WhatsApp neste aparelho.'); }
  }

  async function callLead(lead: Lead) {
    const normalized = normalizeBrazilianPhone(lead.phone);
    if (!normalized) {
      setMessage('Esse lead não tem telefone válido para ligar.');
      return;
    }
    try { await Linking.openURL(`tel:+${normalized}`); } catch { setMessage('Não consegui iniciar a ligação.'); }
  }

  function deleteLead(lead: Lead) {
    if (confirmDeleteId !== lead.id) {
      setConfirmDeleteId(lead.id);
      return;
    }
    if (lead.notificationId) {
      Notifications.cancelScheduledNotificationAsync(lead.notificationId).catch(() => undefined);
    }
    setLeads((current) => current.filter((item) => item.id !== lead.id));
    setConfirmDeleteId(undefined);
    setMessage('Lead excluído.');
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
    <ScrollView ref={scrollRef} style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>LEADS E FOLLOW-UP</Text>
      <Text style={styles.title}>Quem chamar hoje</Text>
      <Text style={styles.subtitle}>
        Vencidos primeiro, ação em um toque e nenhum lead esfriando sem você saber.
      </Text>

      <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={() => { clearForm(); setShowForm(true); }}>
        <Text style={styles.primaryButtonText}>+ Novo lead colando conversa</Text>
      </Pressable>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryNumber}>{summary.overdue}</Text>
          <Text style={styles.summaryLabel}>Vencidos</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryNumber}>{summary.today}</Text>
          <Text style={styles.summaryLabel}>Hoje</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryNumber}>{summary.open}</Text>
          <Text style={styles.summaryLabel}>Abertos</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryNumber}>{summary.won}</Text>
          <Text style={styles.summaryLabel}>Fechados</Text>
        </View>
      </View>
      {summary.conversionPercent !== undefined ? (
        <Text style={styles.help}>
          Conversão dos encerrados: {summary.conversionPercent.toFixed(0)}% ({summary.won} fechado(s), {summary.lost} perdido(s)).
        </Text>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Funil ({leads.length})</Text>
        <TextInput style={styles.input} value={query} onChangeText={setQuery} placeholder="Buscar nome, telefone, veículo..." />
        <View style={styles.chips}>
          <Pressable accessibilityRole="button" style={[styles.chip, stageFilter === 'open' && styles.chipActive]} onPress={() => setStageFilter('open')}>
            <Text style={[styles.chipText, stageFilter === 'open' && styles.chipTextActive]}>Abertos</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={[styles.chip, stageFilter === 'all' && styles.chipActive]} onPress={() => setStageFilter('all')}>
            <Text style={[styles.chipText, stageFilter === 'all' && styles.chipTextActive]}>Todos</Text>
          </Pressable>
          {STAGES.map((item) => (
            <Pressable accessibilityRole="button" key={item} style={[styles.chip, stageFilter === item && styles.chipActive]} onPress={() => setStageFilter(item)}>
              <Text style={[styles.chipText, stageFilter === item && styles.chipTextActive]}>{LEAD_STAGE_LABELS[item]}</Text>
            </Pressable>
          ))}
        </View>

        {!loaded ? <Text style={styles.help}>Carregando leads...</Text> : null}
        {loaded && visibleLeads.length === 0 ? (
          <Text style={styles.help}>Nenhum lead aqui. Toque em + Novo lead e cole a conversa para preencher.</Text>
        ) : null}

        {visibleLeads.map((lead) => {
          const state = followUpState(lead);
          return (
            <View key={lead.id} style={styles.lead}>
              <View style={styles.leadHeader}>
                <Text style={styles.leadName}>{lead.name}</Text>
                <Text style={[styles.badge, state === 'overdue' && styles.badgeOverdue, state === 'today' && styles.badgeToday]}>
                  {FOLLOW_UP_LABELS[state]}
                </Text>
              </View>
              <Text style={styles.leadMeta}>
                {LEAD_STAGE_LABELS[lead.stage]}
                {lead.source ? ` • ${lead.source}` : ''}
                {lead.phone ? ` • ${lead.phone}` : ''}
              </Text>
              {lead.vehicleLabel ? <Text style={styles.leadVehicle}>{lead.vehicleLabel}</Text> : null}
              {lead.nextAction ? <Text style={styles.help}>Próxima ação: {lead.nextAction}</Text> : null}
              <Text style={styles.help}>Follow-up: {formatBrazilianDate(lead.nextFollowUpDate)}</Text>
              {lead.notes ? <Text style={styles.help}>{lead.notes}</Text> : null}
              {lead.history?.length ? (
                <View style={styles.history}>
                  <Text style={styles.historyTitle}>Histórico</Text>
                  {lead.history.slice(0, 5).map((entry) => (
                    <Text key={entry.id} style={styles.help}>
                      {new Date(entry.at).toLocaleDateString('pt-BR')} • {entry.text}
                    </Text>
                  ))}
                </View>
              ) : null}

              <View style={styles.chips}>
                {STAGES.filter((item) => item !== lead.stage).map((item) => (
                  <Pressable accessibilityRole="button" key={item} style={styles.chip} onPress={() => updateLead(lead, { stage: item })}>
                    <Text style={styles.chipText}>{LEAD_STAGE_LABELS[item]}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.row}>
                <Pressable accessibilityRole="button" style={[styles.whatsappButton, styles.half]} onPress={() => openWhatsApp(lead)}>
                  <Text style={styles.primaryButtonText}>WhatsApp</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={[styles.secondaryButton, styles.half]} onPress={() => callLead(lead)}>
                  <Text style={styles.secondaryButtonText}>Ligar</Text>
                </Pressable>
              </View>
              <Pressable accessibilityRole="button"
                style={styles.secondaryButton}
                onPress={() =>
                  router.push({
                    pathname: '/proposal',
                    params: { leadId: lead.id, vehicleId: lead.vehicleId },
                  })
                }
              >
                <Text style={styles.secondaryButtonText}>Gerar proposta para este lead</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={() => markContacted(lead)}>
                <Text style={styles.secondaryButtonText}>Registrar contato e reagendar +2 dias</Text>
              </Pressable>
              <View style={styles.row}>
                <Pressable accessibilityRole="button" style={[styles.secondaryButton, styles.half]} onPress={() => editLead(lead)}>
                  <Text style={styles.secondaryButtonText}>Editar</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={[styles.dangerButton, styles.half]} onPress={() => deleteLead(lead)}>
                  <Text style={styles.dangerButtonText}>
                    {confirmDeleteId === lead.id ? 'Confirmar exclusão' : 'Excluir'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>


      {showForm ? (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{editingId ? 'Editar lead' : 'Novo lead'}</Text>
        <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={pasteLeadText}>
          <Text style={styles.primaryButtonText}>Colar conversa e preencher</Text>
        </Pressable>
        <Text style={styles.label}>Nome</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nome do interessado" />
        <Text style={styles.label}>WhatsApp / telefone</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="(11) 99999-9999" />

        <Text style={styles.label}>Veículo de interesse</Text>
        <View style={styles.chips}>
          <Pressable accessibilityRole="button" style={[styles.chip, !vehicleId && styles.chipActive]} onPress={() => setVehicleId(undefined)}>
            <Text style={[styles.chipText, !vehicleId && styles.chipTextActive]}>Sem veículo</Text>
          </Pressable>
          {vehicles.map((vehicle) => (
            <Pressable accessibilityRole="button"
              key={vehicle.id}
              style={[styles.chip, vehicleId === vehicle.id && styles.chipActive]}
              onPress={() => setVehicleId(vehicle.id)}
            >
              <Text style={[styles.chipText, vehicleId === vehicle.id && styles.chipTextActive]}>
                {vehicle.make} {vehicle.model} {vehicle.modelYear}
              </Text>
            </Pressable>
          ))}
        </View>
        {vehicles.length === 0 ? (
          <Text style={styles.help}>Cadastre veículos no estoque para vincular leads a eles.</Text>
        ) : null}

        <Text style={styles.label}>Origem</Text>
        <View style={styles.chips}>
          {SOURCES.map((item) => (
            <Pressable accessibilityRole="button" key={item} style={[styles.chip, source === item && styles.chipActive]} onPress={() => setSource(item)}>
              <Text style={[styles.chipText, source === item && styles.chipTextActive]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Etapa</Text>
        <View style={styles.chips}>
          {STAGES.map((item) => (
            <Pressable accessibilityRole="button" key={item} style={[styles.chip, stage === item && styles.chipActive]} onPress={() => setStage(item)}>
              <Text style={[styles.chipText, stage === item && styles.chipTextActive]}>{LEAD_STAGE_LABELS[item]}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Próxima ação</Text>
        <TextInput style={styles.input} value={nextAction} onChangeText={setNextAction} placeholder="Enviar fotos, passar proposta, agendar visita..." />
        <View style={styles.chips}>
          {['Chamar no WhatsApp', 'Enviar fotos', 'Passar proposta', 'Agendar visita', 'Retomar conversa'].map((item) => (
            <Pressable accessibilityRole="button" key={item} style={[styles.chip, nextAction === item && styles.chipActive]} onPress={() => setNextAction(item)}>
              <Text style={[styles.chipText, nextAction === item && styles.chipTextActive]}>{item}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Follow-up em</Text>
        <TextInput style={styles.input} value={followUpDate} onChangeText={setFollowUpDate} placeholder="DD/MM/AAAA" keyboardType="numeric" />
        <View style={styles.chips}>
          <Pressable accessibilityRole="button" style={styles.chip} onPress={() => setQuickFollowUp(0)}><Text style={styles.chipText}>Hoje</Text></Pressable>
          <Pressable accessibilityRole="button" style={styles.chip} onPress={() => setQuickFollowUp(1)}><Text style={styles.chipText}>Amanhã</Text></Pressable>
          <Pressable accessibilityRole="button" style={styles.chip} onPress={() => setQuickFollowUp(3)}><Text style={styles.chipText}>Em 3 dias</Text></Pressable>
          <Pressable accessibilityRole="button" style={styles.chip} onPress={() => setQuickFollowUp(7)}><Text style={styles.chipText}>Em 7 dias</Text></Pressable>
        </View>

        <Text style={styles.label}>Observações</Text>
        <TextInput style={[styles.input, styles.multiline]} value={notes} onChangeText={setNotes} placeholder="Quer financiar, tem troca, pediu desconto..." multiline />

        <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={saveLead}>
          <Text style={styles.primaryButtonText}>{editingId ? 'Salvar alterações' : 'Salvar lead'}</Text>
        </Pressable>
        {editingId ? (
          <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={clearForm}>
            <Text style={styles.secondaryButtonText}>Cancelar edição</Text>
          </Pressable>
        ) : null}
      </View>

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
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  summaryCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 24, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: '#DCE6F1' },
  summaryNumber: { color: '#0B1B2E', fontSize: 26, fontWeight: '900' },
  summaryLabel: { color: '#5D7288', fontWeight: '800', marginTop: 2 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 26, padding: 18, marginTop: 16, borderWidth: 1, borderColor: '#DCE6F1' },
  cardTitle: { color: '#0B1B2E', fontSize: 21, fontWeight: '900', marginBottom: 8 },
  label: { color: '#334E68', fontWeight: '800', marginTop: 14, marginBottom: 6 },
  help: { color: '#5D7288', lineHeight: 20, marginTop: 6 },
  input: { backgroundColor: '#F7FAFD', borderWidth: 1, borderColor: '#CFDEEC', borderRadius: 26, paddingHorizontal: 12, paddingVertical: 11, color: '#0B1B2E', fontSize: 16 },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  backupInput: { minHeight: 110, textAlignVertical: 'top', fontSize: 12 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { borderWidth: 1, borderColor: '#CFDEEC', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#FFFFFF' },
  chipActive: { backgroundColor: '#0B63E5', borderColor: '#0B63E5' },
  chipText: { color: '#334E68', fontWeight: '800' },
  chipTextActive: { color: '#FFFFFF' },
  primaryButton: { backgroundColor: '#0B63E5', borderRadius: 999, padding: 15, alignItems: 'center', marginTop: 18 },
  whatsappButton: { backgroundColor: '#16A34A', borderRadius: 20, padding: 13, alignItems: 'center', marginTop: 12 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  secondaryButton: { borderWidth: 1, borderColor: '#0B63E5', borderRadius: 20, padding: 13, alignItems: 'center', marginTop: 12, backgroundColor: '#EAF3FF' },
  secondaryButtonText: { color: '#0B63E5', fontWeight: '900', textAlign: 'center' },
  dangerButton: { borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 20, padding: 13, alignItems: 'center', marginTop: 12, backgroundColor: '#FDECEC' },
  dangerButtonText: { color: '#C81E3A', fontWeight: '900' },
  lead: { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 16, marginTop: 16 },
  leadHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  leadName: { flex: 1, color: '#0B1B2E', fontSize: 19, fontWeight: '900' },
  badge: { color: '#5D7288', backgroundColor: '#F4F8FC', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, fontWeight: '900', overflow: 'hidden' },
  badgeOverdue: { color: '#C81E3A', backgroundColor: '#3B1720' },
  badgeToday: { color: '#92600A', backgroundColor: '#FFF4D6' },
  leadMeta: { color: '#5D7288', marginTop: 4 },
  leadVehicle: { color: '#0B63E5', fontWeight: '900', marginTop: 6 },
  history: { backgroundColor: '#F7FAFD', borderRadius: 26, padding: 12, marginTop: 10 },
  historyTitle: { color: '#334E68', fontWeight: '900' },
});
