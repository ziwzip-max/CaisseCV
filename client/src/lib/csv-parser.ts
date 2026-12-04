export function parseCSVLine(line: string, sep = ","): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === sep) {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
  }
  result.push(current.trim());
  return result;
}

// Excel en français enregistre les CSV avec ";" : on détecte le séparateur sur l'en-tête.
export function parseCSV(text: string): string[][] {
  const lines = text.replace(/^\uFEFF/, "").split("\n").filter(l => l.trim());
  const sep = (lines[0]?.split(";").length ?? 0) > (lines[0]?.split(",").length ?? 0) ? ";" : ",";
  return lines.map(l => parseCSVLine(l, sep));
}
