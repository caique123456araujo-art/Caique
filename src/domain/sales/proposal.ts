export interface ProposalInput {
  vehicleLabel: string;
  clientName?: string;
  price: number;
  downPayment?: number;
  tradeInLabel?: string;
  tradeInValue?: number;
  installments: number;
  monthlyRatePercent: number;
  validityDays?: number;
  brand?: string;
  contactPhone?: string;
  notes?: string;
}

export interface ProposalCalculation {
  financedAmount: number;
  monthlyPayment: number;
  totalInstallments: number;
  totalCost: number;
  totalInterest: number;
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
  });
}

export function calculateProposal(input: ProposalInput): ProposalCalculation {
  const downPayment = input.downPayment ?? 0;
  const tradeInValue = input.tradeInValue ?? 0;
  if (!Number.isFinite(input.price) || input.price <= 0) {
    throw new Error('Informe o valor do veículo.');
  }
  if (downPayment < 0 || tradeInValue < 0) {
    throw new Error('Entrada e troca não podem ser negativas.');
  }
  if (downPayment + tradeInValue > input.price) {
    throw new Error('Entrada + troca não podem passar do valor do veículo.');
  }
  if (
    !Number.isInteger(input.installments) ||
    input.installments < 1 ||
    input.installments > 96
  ) {
    throw new Error('Parcelas devem ficar entre 1 e 96.');
  }
  if (
    !Number.isFinite(input.monthlyRatePercent) ||
    input.monthlyRatePercent < 0 ||
    input.monthlyRatePercent > 10
  ) {
    throw new Error('Taxa mensal deve ficar entre 0% e 10%.');
  }

  const financedAmount = input.price - downPayment - tradeInValue;
  const rate = input.monthlyRatePercent / 100;
  const monthlyPayment =
    financedAmount === 0
      ? 0
      : rate === 0
        ? financedAmount / input.installments
        : (financedAmount * rate) / (1 - Math.pow(1 + rate, -input.installments));
  const totalInstallments = monthlyPayment * input.installments;
  return {
    financedAmount,
    monthlyPayment,
    totalInstallments,
    totalCost: downPayment + tradeInValue + totalInstallments,
    totalInterest: totalInstallments - financedAmount,
  };
}

export function buildProposalMessage(
  input: ProposalInput,
  calculation: ProposalCalculation = calculateProposal(input),
  now: Date = new Date(),
): string {
  const lines: string[] = [];
  const brand = input.brand?.trim();
  lines.push(`📄 *PROPOSTA${brand ? ` — ${brand}` : ''}*`, '');
  if (input.clientName?.trim()) lines.push(`Cliente: ${input.clientName.trim()}`);
  lines.push(`Veículo: *${input.vehicleLabel}*`);
  lines.push(`Valor: *${formatBRL(input.price)}*`);
  if (input.downPayment) lines.push(`Entrada: ${formatBRL(input.downPayment)}`);
  if (input.tradeInValue) {
    lines.push(
      `Troca${input.tradeInLabel?.trim() ? ` (${input.tradeInLabel.trim()})` : ''}: ${formatBRL(input.tradeInValue)}`,
    );
  }
  if (calculation.financedAmount > 0) {
    lines.push(`Saldo financiado: ${formatBRL(calculation.financedAmount)}`);
    lines.push(
      `*${input.installments}x de ${formatBRL(calculation.monthlyPayment)}* (taxa simulada de ${input.monthlyRatePercent.toLocaleString('pt-BR')}% ao mês)`,
    );
  } else {
    lines.push('*Sem saldo a financiar.*');
  }
  if (input.notes?.trim()) lines.push('', input.notes.trim());
  const validityDays = input.validityDays ?? 3;
  if (validityDays > 0) {
    const validUntil = new Date(now);
    validUntil.setDate(validUntil.getDate() + validityDays);
    lines.push(
      '',
      `Validade: ${validityDays} dia(s), até ${validUntil.toLocaleDateString('pt-BR')}.`,
    );
  }
  lines.push(
    'Simulação sujeita à análise e aprovação de crédito. Valores podem mudar conforme financeira, cadastro e avaliação da troca.',
  );
  if (input.contactPhone?.trim()) {
    lines.push('', `📲 Propostas: ${input.contactPhone.trim()}`);
  }
  return lines.join('\n');
}
