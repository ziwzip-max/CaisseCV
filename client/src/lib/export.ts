import { formatDateFR } from "./helpers";

function todayFR(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function exportTableToCSV(
  title: string,
  headers: string[],
  rows: string[][],
  summaryRows: string[][],
  filename: string
) {
  const bom = "\uFEFF";
  let csv = bom;
  csv += `${title}\n`;
  csv += `Exporte le ${todayFR()}\n\n`;
  csv += headers.join(";") + "\n";
  rows.forEach(row => {
    csv += row.join(";") + "\n";
  });
  if (summaryRows.length) {
    csv += "\n";
    summaryRows.forEach(row => {
      csv += row.join(";") + "\n";
    });
  }

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
}

export function printTable(
  title: string,
  headers: string[],
  rows: string[][],
  summaryRows: string[][],
  userName: string
) {
  const win = window.open("", "_blank");
  if (!win) return;

  const html = `
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="utf-8">
      <title>${title}</title>
      <style>
        body { font-family: 'Open Sans', Arial, sans-serif; padding: 30px; color: #333; }
        h1 { font-size: 20px; margin-bottom: 4px; }
        .meta { color: #666; font-size: 12px; margin-bottom: 20px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; font-size: 13px; }
        th { background: #f5a623; color: white; }
        tr:nth-child(even) { background: #fafafa; }
        .summary { font-weight: bold; background: #fff8e1 !important; }
        @media print { body { padding: 10px; } }
      </style>
    </head>
    <body>
      <h1>${title}</h1>
      <p class="meta">Exporte le ${todayFR()} | Utilisateur: ${userName}</p>
      <table>
        <thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead>
        <tbody>
          ${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join("")}</tr>`).join("")}
          ${summaryRows.map(row => `<tr class="summary">${row.map(cell => `<td>${cell}</td>`).join("")}</tr>`).join("")}
        </tbody>
      </table>
      <script>window.print();</script>
    </body>
    </html>
  `;
  win.document.write(html);
  win.document.close();
}
