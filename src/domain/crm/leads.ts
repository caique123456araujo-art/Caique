export type LeadStage =
  | 'new'
  | 'contacted'
  | 'negotiating'
  | 'proposal'
  | 'won'
  | 'lost';

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  new: 'Novo',
  contacted: 'Contatado',
  negotiating: 'Negociando',
  proposal: 'Proposta',
  won: 'Fechado',
  lost: 'Perdido',
};

export interface LeadHistoryEntry {
  id: string;
  at: string;
  kind: 'created' | 'stage' | 'contact' | 'proposal' | 'note' | 'follow-up';
  text: string;
}

export interface Lead {
  id: string;
  name: string;
  phone?: string;
  vehicleId?: string;
  vehicleLabel?: string;
  stage: LeadStage;
  source?: string;
  notes?: string;
  nextAction?: string;
  /** Local calendar date in YYYY-MM-DD format. */
  nextFollowUpDate?: string;
  lastContactAt?: string;
  notificationId?: string;
  history?: LeadHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export type FollowUpState = 'overdue' | 'today' | 'upcoming' | 'none' | 'closed';

export function isClosedLead(lead: Pick<Lead, 'stage'>): boolean {
  return lead.stage === 'won' || lead.stage === 'lost';
}

export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateString(dateString: string, days: number): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

export function parseBrazilianDate(value: string): string | undefined {
  const match = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return undefined;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return undefined;
  }
  return toLocalDateString(date);
}

export function formatBrazilianDate(dateString?: string): string {
  if (!dateString) return 'Sem data';
  const [year, month, day] = dateString.split('-');
  return `${day}/${month}/${year}`;
}

export function followUpState(
  lead: Pick<Lead, 'stage' | 'nextFollowUpDate'>,
  now: Date = new Date(),
): FollowUpState {
  if (isClosedLead(lead)) return 'closed';
  if (!lead.nextFollowUpDate) return 'none';
  const today = toLocalDateString(now);
  if (lead.nextFollowUpDate < today) return 'overdue';
  if (lead.nextFollowUpDate === today) return 'today';
  return 'upcoming';
}

const URGENCY_ORDER: Record<FollowUpState, number> = {
  overdue: 0,
  today: 1,
  upcoming: 2,
  none: 3,
  closed: 4,
};

export function sortLeadsByUrgency(leads: Lead[], now: Date = new Date()): Lead[] {
  return [...leads].sort((a, b) => {
    const urgency =
      URGENCY_ORDER[followUpState(a, now)] - URGENCY_ORDER[followUpState(b, now)];
    if (urgency !== 0) return urgency;
    const aDate = a.nextFollowUpDate ?? '9999-12-31';
    const bDate = b.nextFollowUpDate ?? '9999-12-31';
    if (aDate !== bDate) return aDate.localeCompare(bDate);
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterLeads(
  leads: Lead[],
  query: string,
  stage: LeadStage | 'all' | 'open',
): Lead[] {
  const normalized = normalizeText(query);
  return leads.filter((lead) => {
    if (stage === 'open' && isClosedLead(lead)) return false;
    if (stage !== 'all' && stage !== 'open' && lead.stage !== stage) return false;
    if (!normalized) return true;
    const haystack = normalizeText(
      `${lead.name} ${lead.phone ?? ''} ${lead.vehicleLabel ?? ''} ${lead.source ?? ''} ${lead.nextAction ?? ''}`,
    );
    return normalized.split(/\s+/).every((term) => haystack.includes(term));
  });
}

export interface LeadSummary {
  open: number;
  overdue: number;
  today: number;
  won: number;
  lost: number;
  conversionPercent?: number;
}

export function summarizeLeads(leads: Lead[], now: Date = new Date()): LeadSummary {
  const summary: LeadSummary = { open: 0, overdue: 0, today: 0, won: 0, lost: 0 };
  for (const lead of leads) {
    if (!isClosedLead(lead)) summary.open += 1;
    if (lead.stage === 'won') summary.won += 1;
    if (lead.stage === 'lost') summary.lost += 1;
    const state = followUpState(lead, now);
    if (state === 'overdue') summary.overdue += 1;
    if (state === 'today') summary.today += 1;
  }
  const closed = summary.won + summary.lost;
  if (closed > 0) summary.conversionPercent = (summary.won / closed) * 100;
  return summary;
}

export function normalizeBrazilianPhone(phone?: string): string | undefined {
  if (!phone) return undefined;
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  if (digits.length < 12 || digits.length > 13) return undefined;
  return digits;
}

export function buildWhatsAppLink(lead: Lead, message?: string): string | undefined {
  const phone = normalizeBrazilianPhone(lead.phone);
  if (!phone) return undefined;
  const text = message ?? buildLeadMessage(lead);
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function buildLeadMessage(lead: Lead): string {
  const firstName = lead.name.trim().split(/\s+/)[0] || 'tudo bem';
  const vehicle = lead.vehicleLabel ? ` sobre o ${lead.vehicleLabel}` : '';
  return `Olá, ${firstName}! Tudo bem? Passando para dar sequência${vehicle}. Posso te ajudar com mais alguma informação?`;
}

export interface LeadsBackup {
  app: 'InvestigaCar';
  kind: 'leads';
  version: 1;
  exportedAt: string;
  leads: Lead[];
}

export function serializeLeadsBackup(leads: Lead[], exportedAt: string): string {
  const backup: LeadsBackup = {
    app: 'InvestigaCar',
    kind: 'leads',
    version: 1,
    exportedAt,
    leads,
  };
  return JSON.stringify(backup, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isLead(value: unknown): value is Lead {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    ['new', 'contacted', 'negotiating', 'proposal', 'won', 'lost'].includes(
      String(value.stage),
    ) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function parseLeadsBackup(text: string): LeadsBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Backup inválido: não é um JSON válido.');
  }
  if (
    !isRecord(parsed) ||
    parsed.app !== 'InvestigaCar' ||
    parsed.kind !== 'leads' ||
    parsed.version !== 1 ||
    !Array.isArray(parsed.leads) ||
    !parsed.leads.every(isLead)
  ) {
    throw new Error('Backup de leads inválido ou incompleto.');
  }
  return {
    app: 'InvestigaCar',
    kind: 'leads',
    version: 1,
    exportedAt:
      typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    leads: parsed.leads,
  };
}


export function appendLeadHistory(
  lead: Lead,
  kind: LeadHistoryEntry['kind'],
  text: string,
  at: string = new Date().toISOString(),
): Lead {
  const entry: LeadHistoryEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at,
    kind,
    text,
  };
  return { ...lead, history: [entry, ...(lead.history ?? [])].slice(0, 100), updatedAt: at };
}

export interface ParsedLeadText {
  name?: string;
  phone?: string;
  vehicleHint?: string;
}

export function parseLeadText(text: string): ParsedLeadText {
  const cleaned = text.trim();
  if (!cleaned) return {};
  const phone = cleaned.match(/(?:\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[- ]?\d{4}\b/)?.[0];
  const named = cleaned.match(
    /(?:meu nome (?:é|eh)|sou (?:o|a)?|aqui é(?: o| a)?)\s+([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+){0,2})/i,
  );
  const firstLine = cleaned.split('\n')[0]?.trim();
  const name =
    named?.[1]?.trim() ||
    (firstLine && firstLine.length <= 40 && !/\d{4,}/.test(firstLine) && !/^(oi|olá|ola|bom dia|boa tarde|boa noite)\b/i.test(firstLine)
      ? firstLine.replace(/[:\-–].*$/, '').trim()
      : undefined);
  const vehicleHint = cleaned.match(
    /(?:interesse|interessado|quero|vi o anúncio|anúncio)\s+(?:no|na|pelo|pela|do|da)?\s*([^.!?\n]{3,60})/i,
  )?.[1]?.trim();
  return {
    ...(name ? { name } : {}),
    ...(phone ? { phone } : {}),
    ...(vehicleHint ? { vehicleHint } : {}),
  };
}
