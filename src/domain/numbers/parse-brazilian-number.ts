export function parseBrazilianNumber(value: string): number {
  let cleaned = value.trim();
  if (!cleaned) {
    throw new Error("Informe um valor numérico.");
  }

  let negative = false;
  if (cleaned.startsWith("-")) {
    negative = true;
    cleaned = cleaned.slice(1);
  }

  if (/^R\$/i.test(cleaned)) {
    cleaned = cleaned.slice(2).trimStart();
  } else if (/R\$/i.test(cleaned)) {
    throw new Error("Número inválido. O símbolo R$ deve aparecer somente no início.");
  }

  if (cleaned.startsWith("-")) {
    if (negative) {
      throw new Error("Número inválido. Confira o sinal.");
    }
    negative = true;
    cleaned = cleaned.slice(1);
  }

  if (!cleaned || /\s/.test(cleaned)) {
    throw new Error("Número inválido. Não use espaços entre os dígitos.");
  }

  const unsigned = cleaned;
  const commaCount = (unsigned.match(/,/g) ?? []).length;
  if (commaCount > 1) {
    throw new Error("Número inválido. Confira os separadores.");
  }

  let normalized: string;
  if (commaCount === 1) {
    const [integerPart, decimalPart] = unsigned.split(",");
    const validInteger = /^\d+$/.test(integerPart) ||
      /^[1-9]\d{0,2}(?:\.\d{3})+$/.test(integerPart);
    if (!validInteger || !/^\d+$/.test(decimalPart)) {
      throw new Error("Número inválido. Use agrupamento de milhares válido, como 1.234,56.");
    }
    normalized = `${integerPart.replace(/\./g, "")}.${decimalPart}`;
  } else {
    const dotCount = (unsigned.match(/\./g) ?? []).length;
    if (dotCount > 1) {
      if (!/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(unsigned)) {
        throw new Error("Número inválido. Confira o agrupamento de milhares.");
      }
      normalized = unsigned.replace(/\./g, "");
    } else if (dotCount === 1) {
      const [integerPart, decimalPart] = unsigned.split(".");
      if (!/^\d+$/.test(integerPart) || !/^\d+$/.test(decimalPart)) {
        throw new Error("Número inválido. Confira os separadores.");
      }
      const isThousandsGroup = /^[1-9]\d{0,2}$/.test(integerPart) && /^\d{3}$/.test(decimalPart);
      normalized = isThousandsGroup ? `${integerPart}${decimalPart}` : unsigned;
    } else {
      if (!/^\d+$/.test(unsigned)) {
        throw new Error("Número inválido. Confira os separadores.");
      }
      normalized = unsigned;
    }
  }

  const parsed = Number(`${negative ? "-" : ""}${normalized}`);
  if (!Number.isFinite(parsed)) {
    throw new Error("O valor informado está fora do limite permitido.");
  }
  return parsed;
}
