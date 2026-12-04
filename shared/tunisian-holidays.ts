const FIXED_HOLIDAYS: Record<string, string> = {
  "01-01": "Jour de l'An",
  "01-14": "Fête de la Révolution du 14 Janvier",
  "03-20": "Fête de l'Indépendance",
  "04-09": "Journée des Martyrs",
  "05-01": "Fête du Travail",
  "07-25": "Fête de la République",
  "08-13": "Journée de la Femme",
  "10-15": "Journée de l'Évacuation",
};

const VARIABLE_HOLIDAYS: Record<string, string> = {
  "2025-03-30": "Aïd el-Fitr (approx.)",
  "2025-03-31": "Aïd el-Fitr (approx.)",
  "2025-06-06": "Aïd el-Adha (approx.)",
  "2025-06-07": "Aïd el-Adha (approx.)",
  "2025-06-27": "Nouvel An Hégirien (approx.)",
  "2025-09-04": "Mawlid (approx.)",

  "2026-03-19": "Aïd el-Fitr (approx.)",
  "2026-03-20": "Aïd el-Fitr (approx.)",
  "2026-05-26": "Aïd el-Adha (approx.)",
  "2026-05-27": "Aïd el-Adha (approx.)",
  "2026-06-17": "Nouvel An Hégirien (approx.)",
  "2026-08-25": "Mawlid (approx.)",

  "2027-03-09": "Aïd el-Fitr (approx.)",
  "2027-03-10": "Aïd el-Fitr (approx.)",
  "2027-05-16": "Aïd el-Adha (approx.)",
  "2027-05-17": "Aïd el-Adha (approx.)",
  "2027-06-06": "Nouvel An Hégirien (approx.)",
  "2027-08-14": "Mawlid (approx.)",

  "2028-02-26": "Aïd el-Fitr (approx.)",
  "2028-02-27": "Aïd el-Fitr (approx.)",
  "2028-05-04": "Aïd el-Adha (approx.)",
  "2028-05-05": "Aïd el-Adha (approx.)",
  "2028-05-24": "Nouvel An Hégirien (approx.)",
  "2028-08-01": "Mawlid (approx.)",

  "2029-02-14": "Aïd el-Fitr (approx.)",
  "2029-02-15": "Aïd el-Fitr (approx.)",
  "2029-04-23": "Aïd el-Adha (approx.)",
  "2029-04-24": "Aïd el-Adha (approx.)",
  "2029-05-14": "Nouvel An Hégirien (approx.)",
  "2029-07-21": "Mawlid (approx.)",

  "2030-02-03": "Aïd el-Fitr (approx.)",
  "2030-02-04": "Aïd el-Fitr (approx.)",
  "2030-04-12": "Aïd el-Adha (approx.)",
  "2030-04-13": "Aïd el-Adha (approx.)",
  "2030-05-03": "Nouvel An Hégirien (approx.)",
  "2030-07-10": "Mawlid (approx.)",
};

export function getBuiltInHolidays(startYear: number, endYear: number): Array<{ date: string; name: string }> {
  const holidays = new Map<string, string>();

  for (let year = startYear; year <= endYear; year++) {
    for (const [monthDay, name] of Object.entries(FIXED_HOLIDAYS)) {
      holidays.set(`${year}-${monthDay}`, name);
    }
  }

  for (const [date, name] of Object.entries(VARIABLE_HOLIDAYS)) {
    const year = Number(date.slice(0, 4));
    if (year >= startYear && year <= endYear) {
      holidays.set(date, name);
    }
  }

  return Array.from(holidays.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, name]) => ({ date, name }));
}

export function getHolidayName(dateStr: string): string | null {
  if (VARIABLE_HOLIDAYS[dateStr]) return VARIABLE_HOLIDAYS[dateStr];
  const mmdd = dateStr.slice(5);
  if (FIXED_HOLIDAYS[mmdd]) return FIXED_HOLIDAYS[mmdd];
  return null;
}
