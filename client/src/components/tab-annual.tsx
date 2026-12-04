import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { CalendarDays, FileText, FileSpreadsheet } from "lucide-react";
import { getMonthName, formatMontant, yearOptions, fmtDT } from "@/lib/helpers";
import { exportTableToCSV, printTable } from "@/lib/export";
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface YearlyStats {
  month: number;
  totalServices: number;
  totalVentes: number;
  revenusColis: number;
  totalRevenus: number;
  totalFactures: number;
  totalSalaires: number;
  totalDepenses: number;
  soldeNet: number;
}

export function TabAnnual() {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const { data: rawYearlyData = [], isLoading } = useQuery<YearlyStats[]>({
    queryKey: ["/api/stats/year", selectedYear],
  });
  const yearlyData = Array.isArray(rawYearlyData) ? rawYearlyData : [];
  // Année précédente, pour comparer mois par mois
  const { data: rawPrev = [] } = useQuery<YearlyStats[]>({
    queryKey: ["/api/stats/year", selectedYear - 1],
  });
  const prevData = Array.isArray(rawPrev) ? rawPrev : [];
  const prevRevenus = (m: number) => prevData.find(p => p.month === m)?.totalRevenus ?? 0;

  const chartData = yearlyData.map((stat) => ({
    name: getMonthName(stat.month).slice(0, 3),
    revenus: stat.totalRevenus,
    depenses: stat.totalDepenses,
    precedent: prevRevenus(stat.month),
  }));
  const hasPrev = prevData.some(p => p.totalRevenus > 0);

  // Évolution des revenus par rapport au même mois de l'année précédente
  const evolution = (m: number, cur: number) => {
    const prev = prevRevenus(m);
    if (!prev) return "—";
    const pct = Math.round(((cur - prev) / prev) * 100);
    return `${pct > 0 ? "+" : ""}${pct} %`;
  };

  const totalRevenus = yearlyData.reduce((sum, s) => sum + s.totalRevenus, 0);
  const totalDepenses = yearlyData.reduce((sum, s) => sum + s.totalDepenses, 0);
  const totalSoldeNet = yearlyData.reduce((sum, s) => sum + s.soldeNet, 0);

  const handleExportPDF = () => {
    const headers = ["Mois", "Revenus (DT)", "Dépenses (DT)", "Solde Net (DT)", `Revenus vs ${selectedYear - 1}`];
    const rows = yearlyData.map((stat) => [
      getMonthName(stat.month),
      fmtDT(stat.totalRevenus),
      fmtDT(stat.totalDepenses),
      fmtDT(stat.soldeNet),
      evolution(stat.month, stat.totalRevenus),
    ]);
    const summary = [["TOTAL ANNUEL", fmtDT(totalRevenus), fmtDT(totalDepenses), fmtDT(totalSoldeNet), ""]];
    printTable(`Rapport Annuel — ${selectedYear}`, headers, rows, summary, "");
  };

  const handleExportExcel = () => {
    const headers = ["Mois", "Revenus (DT)", "Dépenses (DT)", "Solde Net (DT)", `Revenus vs ${selectedYear - 1}`];
    const rows = yearlyData.map((stat) => [
      getMonthName(stat.month),
      fmtDT(stat.totalRevenus),
      fmtDT(stat.totalDepenses),
      fmtDT(stat.soldeNet),
      evolution(stat.month, stat.totalRevenus),
    ]);
    const summary = [["TOTAL ANNUEL", fmtDT(totalRevenus), fmtDT(totalDepenses), fmtDT(totalSoldeNet), ""]];
    exportTableToCSV(`Rapport Annuel — ${selectedYear}`, headers, rows, summary, `rapport_annuel_${selectedYear}.csv`);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <CalendarDays className="w-5 h-5" />
          Rapport Annuel
        </h2>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleExportPDF} data-testid="button-export-pdf-annual">
            <FileText className="w-3.5 h-3.5 mr-1" />
            PDF
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportExcel} data-testid="button-export-excel-annual">
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
            Excel
          </Button>
          <Select value={String(selectedYear)} onValueChange={(v) => setSelectedYear(parseInt(v))}>
            <SelectTrigger className="w-[90px] h-8 text-xs" data-testid="select-annual-year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions().map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" data-testid="loading-spinner" />
        </div>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Revenus vs Dépenses — {selectedYear}</CardTitle>
              {hasPrev && <p className="text-xs text-muted-foreground">Ligne pointillée : revenus de {selectedYear - 1}</p>}
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={350}>
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis tickFormatter={(v: number) => String(Math.round(v / 1000))} />
                  <Tooltip formatter={(v: number, name: string) => [formatMontant(v), name]} />
                  <Legend />
                  <Bar dataKey="revenus" name="Revenus" fill="#1E3A6E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="depenses" name="Dépenses" fill="#C97D0A" radius={[4, 4, 0, 0]} />
                  {hasPrev && <Line dataKey="precedent" name={`Revenus ${selectedYear - 1}`} stroke="#64748b" strokeDasharray="5 4" strokeWidth={2} dot={false} />}
                </ComposedChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Résumé Mensuel — {selectedYear}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="annual-summary-table">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left px-4 py-2 font-semibold">Mois</th>
                      <th className="text-right px-4 py-2 font-semibold">Revenus (DT)</th>
                      <th className="text-right px-4 py-2 font-semibold">Dépenses (DT)</th>
                      <th className="text-right px-4 py-2 font-semibold">Solde Net (DT)</th>
                      <th className="text-right px-4 py-2 font-semibold whitespace-nowrap">vs {selectedYear - 1}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {yearlyData.map((stat, idx) => (
                      <tr key={idx} className="border-b border-border/50 hover:bg-muted/50" data-testid={`table-row-${idx}`}>
                        <td className="px-4 py-2">{getMonthName(stat.month)}</td>
                        <td className="text-right px-4 py-2 tabular-nums whitespace-nowrap text-green-700 dark:text-green-400 font-medium">{formatMontant(stat.totalRevenus)}</td>
                        <td className="text-right px-4 py-2 tabular-nums whitespace-nowrap text-red-700 dark:text-red-400 font-medium">{formatMontant(stat.totalDepenses)}</td>
                        <td className={`text-right px-4 py-2 font-medium ${stat.soldeNet >= 0 ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`} data-testid={`solde-${idx}`}>
                          {formatMontant(stat.soldeNet)}
                        </td>
                        <td className="text-right px-4 py-2 tabular-nums text-muted-foreground">{evolution(stat.month, stat.totalRevenus)}</td>
                      </tr>
                    ))}
                    <tr className="bg-amber-50 dark:bg-amber-950/20 border-t-2 border-border font-semibold" data-testid="annual-summary-row">
                      <td className="px-4 py-3">TOTAL ANNUEL</td>
                      <td className="text-right px-4 py-3 text-green-700 dark:text-green-400">{formatMontant(totalRevenus)}</td>
                      <td className="text-right px-4 py-3 text-red-700 dark:text-red-400">{formatMontant(totalDepenses)}</td>
                      <td className={`text-right px-4 py-3 ${totalSoldeNet >= 0 ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`} data-testid="total-solde-net">
                        {formatMontant(totalSoldeNet)}
                      </td>
                      <td />
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
