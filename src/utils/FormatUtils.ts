export function formatMoney(amount: number): string {
  return '$' + amount.toFixed(2);
}

export function formatPercent(value: number): string {
  return Math.round(value * 100) + '%';
}

export function formatTime(hour: number): string {
  const h = Math.floor(hour);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const display = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return `${display}:00 ${suffix}`;
}

export function formatTemp(temp: number): string {
  return `${Math.round(temp)}°F`;
}
