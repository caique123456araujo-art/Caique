export function parseBrazilianNumber(value: string): number {
  const cleaned = value.trim().replace(/R\$/gi, "").replace(/\s/g, "");
  if (!cleaned) {
    throw new Error("Informe um valor numérico.");
  }

  const commaCount = (cleaned.match(/,/g) ?? []).length;
  if (commaCount > 1) {
    throw new Error("Número inválido. Confira os separadores.");
  }

  let normalized: string;
  if (commaCount === 1) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    const dotCount = (cleaned.match(/\./g) ?? []).length;
    if (dotCount > 1) {
      normalized = cleaned.replace(/\./g, "");
    } else if (dotCount === 1 && /\.\d{3}$/.test(cleaned)) {
      normalized = cleaned.replace(".", "");
    } else {
      normalized = cleaned;
    }
  }

  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    throw new Error("Número inválido. Use, por exemplo, 12.000 ou 10,5.");
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    throw new Error("O valor informado está fora do limite permitido.");
  }
  return parsed;
}
