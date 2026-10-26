export function formatRegistrationCount(value: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function formatPercentage(value: number) {
  return `${Math.round(value)}%`;
}
