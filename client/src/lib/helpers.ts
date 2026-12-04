export function todayStr(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${yyyy}-${mm}-${dd}`;
}

export function formatDateFR(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

// Les montants circulent en millimes entiers (1 DT = 1000 millimes) : jamais de flottants en base.
const dtFormat = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** 1284500 → "1 284,500" */
export function fmtDT(millimes: number): string {
  return dtFormat.format((millimes || 0) / 1000).replace(/\u202f/g, "\u00a0");
}

/** 1284500 → "1 284,500 DT" */
export function formatMontant(millimes: number): string {
  return `${fmtDT(millimes)}\u00a0DT`;
}

/** "12,5" ou "12.5" → 12500 ; NaN si la saisie n'est pas un montant (3 décimales max). */
export function parseMontant(input: string): number {
  const s = String(input ?? "").replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{0,3})?$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 1000);
}

/** 12500 → "12.5", pour pré-remplir un champ de saisie */
export function toInputDT(millimes: number): string {
  return String((millimes || 0) / 1000);
}

export function getMonthName(month: number): string {
  const names = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
  ];
  return names[month] || "";
}

export function getCurrentMonthYear(): { month: number; year: number } {
  const d = new Date();
  return { month: d.getMonth(), year: d.getFullYear() };
}

export function dateMatchesMonth(dateStr: string, month: number, year: number): boolean {
  if (!dateStr) return false;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return false;
  return parseInt(parts[1]) === month + 1 && parseInt(parts[0]) === year;
}

// Années proposées dans les sélecteurs : depuis la mise en service jusqu'à l'an prochain.
export function yearOptions(from = 2026): number[] {
  const last = Math.max(new Date().getFullYear() + 1, from);
  return Array.from({ length: last - from + 1 }, (_, i) => from + i);
}
