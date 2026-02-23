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

export function formatMontant(val: number): string {
  return `${val} DT`;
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
