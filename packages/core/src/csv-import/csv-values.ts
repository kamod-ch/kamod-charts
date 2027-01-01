export type CsvDecimalSeparator = "." | ",";
export type CsvThousandsSeparator = "'" | "." | "," | " " | "none";
export type CsvDateFormat = "YYYY" | "YYYY-MM-DD" | "DD.MM.YYYY";

export interface CsvNumberOptions {
  readonly decimal: CsvDecimalSeparator;
  readonly thousands: CsvThousandsSeparator;
}

export type CsvValueResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: "ambiguous" | "invalid"; readonly message: string };

const otherSeparator = (decimal: CsvDecimalSeparator): CsvDecimalSeparator =>
  decimal === "." ? "," : ".";

export const parseImportNumber = (
  raw: string,
  options: CsvNumberOptions,
): CsvValueResult<number | null> => {
  const text = raw.trim();
  if (text === "") {
    return { ok: true, value: null };
  }
  if (options.thousands !== "none" && options.thousands === options.decimal) {
    return {
      ok: false,
      code: "invalid",
      message: "Thousands separator must differ from the decimal separator",
    };
  }

  const other = otherSeparator(options.decimal);
  if (options.thousands === "none" && text.includes(other)) {
    return {
      ok: false,
      code: "ambiguous",
      message: `Ambiguous number "${text}": "${other}" can be a thousands or decimal separator`,
    };
  }

  let normalized = text;
  if (options.thousands !== "none") {
    const thousand = options.thousands;
    if (normalized.includes(thousand)) {
      const escaped = thousand === " " ? " " : `\\${thousand}`;
      const grouped = new RegExp(`^-?\\d{1,3}(?:${escaped}\\d{3})+(?:\\${options.decimal}\\d+)?$`);
      if (!grouped.test(normalized)) {
        return {
          ok: false,
          code: "invalid",
          message: `Invalid thousands grouping in "${text}"`,
        };
      }
      normalized = normalized.split(thousand).join("");
    }
  }

  if (normalized.includes(other)) {
    return {
      ok: false,
      code: "ambiguous",
      message: `Ambiguous number "${text}"`,
    };
  }

  const pattern = options.decimal === "." ? /^-?\d+(?:\.\d+)?$/ : /^-?\d+(?:,\d+)?$/;
  if (!pattern.test(normalized)) {
    return { ok: false, code: "invalid", message: `Invalid number "${text}"` };
  }
  const numeric = Number(options.decimal === "," ? normalized.replace(",", ".") : normalized);
  if (!Number.isFinite(numeric)) {
    return { ok: false, code: "invalid", message: `Invalid number "${text}"` };
  }
  return { ok: true, value: numeric };
};

const pad = (value: number) => String(value).padStart(2, "0");

export const parseImportDate = (
  raw: string,
  format: CsvDateFormat,
): CsvValueResult<string | number> => {
  const text = raw.trim();
  if (text === "") {
    return { ok: false, code: "invalid", message: "Date is empty" };
  }
  if (format === "YYYY") {
    if (!/^\d{4}$/.test(text)) {
      return {
        ok: false,
        code: "invalid",
        message: `Expected year YYYY, got "${text}"`,
      };
    }
    return { ok: true, value: Number(text) };
  }
  if (format === "YYYY-MM-DD") {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!match) {
      return {
        ok: false,
        code: "invalid",
        message: `Expected date YYYY-MM-DD, got "${text}"`,
      };
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return { ok: false, code: "invalid", message: `Invalid date "${text}"` };
    }
    return { ok: true, value: `${year}-${pad(month)}-${pad(day)}` };
  }
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text);
  if (!match) {
    return {
      ok: false,
      code: "invalid",
      message: `Expected date DD.MM.YYYY, got "${text}"`,
    };
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return { ok: false, code: "invalid", message: `Invalid date "${text}"` };
  }
  return { ok: true, value: `${year}-${pad(month)}-${pad(day)}` };
};
