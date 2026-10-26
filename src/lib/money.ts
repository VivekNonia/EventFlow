const FALLBACK_CURRENCIES = new Set([
  "AED", "AUD", "BRL", "CAD", "CHF", "CNY", "DKK", "EUR", "GBP", "HKD", "INR", "JPY", "KRW", "KWD", "MYR", "NOK", "NZD", "PLN", "RUB", "SAR", "SEK", "SGD", "THB", "TRY", "USD", "ZAR",
]);

function supportedCurrencyCodes() {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: "currency") => string[] };
  try {
    return new Set(intl.supportedValuesOf?.("currency") ?? FALLBACK_CURRENCIES);
  } catch {
    return FALLBACK_CURRENCIES;
  }
}

export function currencyFractionDigits(currency = "INR") {
  const code = currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code) || !supportedCurrencyCodes().has(code)) throw new Error(`Unsupported currency: ${currency || "(empty)"}.`);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).resolvedOptions().maximumFractionDigits ?? 2;
}

function parseMinorUnits(value: string, fractionDigits: number) {
  const normalized = value.trim();
  const pattern = fractionDigits === 0 ? /^\d+$/ : new RegExp(`^\\d+(?:\\.\\d{0,${fractionDigits}})?$`);
  if (!pattern.test(normalized)) throw new Error(`Enter a valid price with up to ${fractionDigits} decimal places.`);
  const [whole, fraction = ""] = normalized.split(".");
  const minor = BigInt(whole) * (10n ** BigInt(fractionDigits)) + BigInt(fraction.padEnd(fractionDigits, "0") || "0");
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("The price is too large.");
  return minor;
}

export function decimalToMinorUnits(value: string, currency = "INR") {
  return Number(parseMinorUnits(value, currencyFractionDigits(currency)));
}

export function minorUnitsToDecimal(minor: number | bigint | undefined = 0, currency = "INR") {
  const fractionDigits = currencyFractionDigits(currency);
  const value = typeof minor === "bigint" ? minor : BigInt(minor);
  if (value < 0n || (typeof minor !== "bigint" && !Number.isSafeInteger(minor))) throw new Error("Minor units must be a non-negative integer.");
  const scale = 10n ** BigInt(fractionDigits);
  const whole = value / scale;
  const fraction = (value % scale).toString().padStart(fractionDigits, "0");
  return fractionDigits ? `${whole}.${fraction}` : whole.toString();
}

export function formatMinorCurrency(minor: number | bigint | undefined = 0, currency = "INR", locale = "en-IN") {
  const code = currency.trim().toUpperCase();
  const fractionDigits = currencyFractionDigits(code);
  const decimal = minorUnitsToDecimal(minor, code);
  const value = typeof minor === "bigint" ? minor : BigInt(minor);
  const scale = 10n ** BigInt(fractionDigits);
  const whole = value / scale;
  const numberFormatter = new Intl.NumberFormat(locale, { useGrouping: true, maximumFractionDigits: 0 });
  const currencyFormatter = new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay: "symbol", minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits });
  const parts = currencyFormatter.formatToParts(0);
  const firstNumeric = parts.findIndex((part) => part.type === "integer");
  const lastNumeric = parts.reduce((last, part, index) => ["integer", "group", "decimal", "fraction"].includes(part.type) ? index : last, -1);
  const prefix = parts.slice(0, firstNumeric).map((part) => part.value).join("");
  const suffix = parts.slice(lastNumeric + 1).map((part) => part.value).join("");
  const decimalSeparator = parts.find((part) => part.type === "decimal")?.value ?? ".";
  const formattedNumber = fractionDigits ? `${numberFormatter.format(whole)}${decimalSeparator}${decimal.split(".")[1]}` : numberFormatter.format(whole);
  return `${prefix}${formattedNumber}${suffix}`;
}
