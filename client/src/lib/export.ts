import { formatDateFR } from "./helpers";

function todayFR(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

// Les cellules viennent de saisies utilisateur : sans échappement, une désignation comme
// <img onerror=…> s'exécuterait dans la fenêtre d'impression avec la session de l'admin.
function escapeHtml(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

// Guillemets si besoin, et neutralise les formules (=, +, -, @) qu'Excel exécuterait.
function csvCell(v: unknown): string {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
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
  csv += headers.map(csvCell).join(";") + "\n";
  rows.forEach(row => {
    csv += row.map(csvCell).join(";") + "\n";
  });
  if (summaryRows.length) {
    csv += "\n";
    summaryRows.forEach(row => {
      csv += row.map(csvCell).join(";") + "\n";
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
      <title>${escapeHtml(title)}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Inter', Arial, sans-serif;
          padding: 36px 40px;
          color: #1E2D4F;
          background: #ffffff;
          font-size: 13px;
          line-height: 1.5;
        }
        .doc-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          border-bottom: 2px solid #1E3A6E;
          padding-bottom: 14px;
          margin-bottom: 22px;
        }
        .brand-name {
          font-size: 11px;
          font-weight: 700;
          color: #C97D0A;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          margin-bottom: 4px;
        }
        h1 {
          font-family: Georgia, 'Times New Roman', serif;
          font-size: 21px;
          font-weight: 400;
          color: #1E3A6E;
          margin-bottom: 4px;
        }
        .meta {
          font-size: 11px;
          color: #5A6B8A;
          margin-top: 2px;
        }
        .doc-date {
          text-align: right;
          font-size: 11px;
          color: #5A6B8A;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 8px;
        }
        th {
          background: #1E3A6E;
          color: #ffffff;
          padding: 9px 12px;
          text-align: left;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.03em;
          border: 1px solid #17306A;
        }
        td {
          border: 1px solid #DDD5C8;
          padding: 7px 12px;
          font-size: 12px;
          color: #1E2D4F;
        }
        tr:nth-child(even) td { background: #FAF8F4; }
        tr:nth-child(odd) td { background: #ffffff; }
        .summary td {
          font-weight: 700;
          background: #FEF3E0 !important;
          color: #92580A !important;
          border-left: 3px solid #C97D0A;
          border-right: 1px solid #DDD5C8;
          border-top: 1px solid #DDD5C8;
          border-bottom: 1px solid #DDD5C8;
        }
        .footer {
          margin-top: 28px;
          padding-top: 12px;
          border-top: 1px solid #DDD5C8;
          font-size: 10px;
          color: #8A9AB5;
          text-align: center;
        }
        @media print {
          body { padding: 16px 20px; }
          .no-print { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="doc-header">
        <div>
          <div class="brand-name">Registre de Caisse — Papeterie</div>
          <h1>${escapeHtml(title)}</h1>
          ${userName ? `<div class="meta">Utilisateur : ${escapeHtml(userName)}</div>` : ""}
        </div>
        <div class="doc-date">
          Exporté le<br><strong>${todayFR()}</strong>
        </div>
      </div>
      <table>
        <thead>
          <tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}
          ${summaryRows.map(row => `<tr class="summary">${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}
        </tbody>
      </table>
      <div class="footer">Document généré automatiquement — Registre de Caisse</div>
      <script>window.print();</script>
    </body>
    </html>
  `;
  win.document.write(html);
  win.document.close();
}
