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

      if (decimalPart.length === 3) {
        if (/^[1-9]\d{0,2}$/.test(integerPart)) {
          // In Brazilian notation, a single dot followed by three digits is a thousands group.
          normalized = `${integerPart}${decimalPart}`;
        } else {
          // Reject ambiguous/malformed three-digit dot groups instead of silently treating them as decimals.
          throw new Error("Número ambíguo. Use vírgula para decimais ou agrupamento de milhares válido.");
        }
      } else {
        // Keep compatibility with decimal-dot input when it cannot be a thousands group.
        normalized = unsigned;
      }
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

  // Reject values whose non-zero fractional part disappears during Number conversion.
  const decimalPart = normalized.split(".")[1];
  const fractionalPartWasLost = decimalPart !== undefined &&
    /[1-9]/.test(decimalPart) &&
    Number.isInteger(parsed);

  // Keep the general numeric parser within JavaScript's safe integer magnitude.
  if (
    !Number.isSafeInteger(Math.trunc(parsed)) ||
    (normalized.includes(".") && Math.abs(parsed) >= Number.MAX_SAFE_INTEGER) ||
    fractionalPartWasLost
  ) {
    throw new Error("O valor informado excede a precisão numérica segura.");
  }

  return parsed;
}

/**
 * Parses a monetary amount using Brazilian separators and validates cent precision.
 * Use parseBrazilianNumber for non-monetary quantities such as years, distance and consumption.
 */
export function parseBrazilianMoney(value: string): number {
  const parsed = parseBrazilianNumber(value);
  let numericPart = value.trim().replace(/^-/, "");
  numericPart = numericPart.replace(/^R\$/i, "").trimStart();

  let decimalDigits = 0;
  if (numericPart.includes(",")) {
    decimalDigits = numericPart.split(",")[1]?.length ?? 0;
  } else {
    const dotCount = (numericPart.match(/\./g) ?? []).length;
    if (dotCount === 1) {
      const [integerPart, fractionPart] = numericPart.split(".");
      // A three-digit suffix after a valid leading group is thousands notation, not decimals.
      if (fractionPart.length !== 3 || !/^[1-9]\d{0,2}$/.test(integerPart)) {
        decimalDigits = fractionPart.length;
      }
    }
  }

  if (decimalDigits > 2) {
    throw new Error("Valor monetário inválido. Use no máximo duas casas decimais.");
  }
  if (!Number.isSafeInteger(Math.round(Math.abs(parsed) * 100))) {
    throw new Error("O valor monetário excede a precisão segura em centavos.");
  }
  return parsed;
}

/**
 * Formats editable numeric input with Brazilian thousands and decimal separators.
 * Dots are treated as thousands separators unless they form an unambiguous
 * one- or two-digit decimal suffix; commas are always the decimal separator.
 */
export function formatBrazilianInput(value: string, allowDecimal = true): string {
  const cleaned = value.replace(/[^\\d,.-]/g, "");
  const negative = cleaned.startsWith("-");
  const unsigned = cleaned.replace(/-/g, "");

  let integerDigits = "";
  let decimalDigits = "";
  let hasDecimal = false;

  if (!allowDecimal) {
    integerDigits = unsigned.replace(/\\D/g, "");
  } else {
    const commaIndex = unsigned.lastIndexOf(",");
    const dotCount = (unsigned.match(/\\./g) ?? []).length;

    if (commaIndex >= 0) {
      integerDigits = unsigned.slice(0, commaIndex).replace(/\\D/g, "");
      decimalDigits = unsigned.slice(commaIndex + 1).replace(/\\D/g, "");
      hasDecimal = true;
    } else if (dotCount === 1) {
      const [before, after] = unsigned.split(".");
      if (after.length <= 2) {
        integerDigits = before.replace(/\\D/g, "");
        decimalDigits = after.replace(/\\D/g, "");
        hasDecimal = true;
      } else {
        integerDigits = unsigned.replace(/\\D/g, "");
      }
    } else {
      integerDigits = unsigned.replace(/\\D/g, "");
    }
  }

  if (!integerDigits && hasDecimal) integerDigits = "0";
  if (!integerDigits && !hasDecimal) return negative ? "-" : "";

  const groupedInteger = integerDigits.replace(/\\B(?=(\\d{3})+(?!\\d))/g, ".");
  return `${negative ? "-" : ""}${groupedInteger}${hasDecimal ? `,${decimalDigits}` : ""}`;
}
