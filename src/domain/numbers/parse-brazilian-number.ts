export function parseBrazilianNumber(value: string): number {
  const cleaned = value.trim().replace(/R\$/gi, "").replace(/\s/g, "");
  if (!cleaned) {
    throw new Error("Informe um valor numérico.");
  }

  const negative = cleaned.startsWith("-");
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  if (!unsigned) {
    throw new Error("Número inválido. Confira os separadores.");
  }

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
