import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { CalendarDays, FileText, FileSpreadsheet } from "lucide-react";
import { getMonthName, formatMontant } from "@/lib/helpers";
import { exportTableToCSV, printTable } from "@/lib/export";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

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
  const [selectedYear, setSelectedYear] = useState(2026);

  const { data: rawYearlyData = [], isLoading } = useQuery<YearlyStats[]>({
    queryKey: ["/api/stats/year", selectedYear],
  });
  const yearlyData = Array.isArray(rawYearlyData) ? rawYearlyData : [];

  const chartData = yearlyData.map((stat, i) => ({
    name: getMonthName(stat.month),
    revenus: stat.totalRevenus,
    depenses: stat.totalDepenses,
    solde: stat.soldeNet,
  }));

  const totalRevenus = yearlyData.reduce((sum, s) => sum + s.totalRevenus, 0);
  const totalDepenses = yearlyData.reduce((sum, s) => sum + s.totalDepenses, 0);
  const totalSoldeNet = yearlyData.reduce((sum, s) => sum + s.soldeNet, 0);

  const handleExportPDF = () => {
    const headers = ["Mois", "Revenus (DT)", "Dépenses (DT)", "Solde Net (DT)"];
    const rows = yearlyData.map((stat) => [
      getMonthName(stat.month),
      String(stat.totalRevenus),
      String(stat.totalDepenses),
      String(stat.soldeNet),
    ]);
    const summary = [["TOTAL ANNUEL", String(totalRevenus), String(totalDepenses), String(totalSoldeNet)]];
    printTable(`Rapport Annuel — ${selectedYear}`, headers, rows, summary, "");
  };

  const handleExportExcel = () => {
    const headers = ["Mois", "Revenus (DT)", "Dépenses (DT)", "Solde Net (DT)"];
    const rows = yearlyData.map((stat) => [
      getMonthName(stat.month),
      String(stat.totalRevenus),
      String(stat.totalDepenses),
      String(stat.soldeNet),
    ]);
    const summary = [["TOTAL ANNUEL", String(totalRevenus), String(totalDepenses), String(totalSoldeNet)]];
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
              {[2026, 2027, 2028, 2029, 2030].map((y) => (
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
          <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" data-testid="loading-spinner" />
        </div>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Revenus vs Dépenses — {selectedYear}</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="revenus" name="Revenus" fill="#22c55e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="depenses" name="Dépenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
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
                    </tr>
                  </thead>
                  <tbody>
                    {yearlyData.map((stat, idx) => (
                      <tr key={idx} className="border-b border-border/50 hover:bg-muted/50" data-testid={`table-row-${idx}`}>
                        <td className="px-4 py-2">{getMonthName(stat.month)}</td>
                        <td className="text-right px-4 py-2 text-green-700 dark:text-green-400 font-medium">{formatMontant(stat.totalRevenus)}</td>
                        <td className="text-right px-4 py-2 text-red-700 dark:text-red-400 font-medium">{formatMontant(stat.totalDepenses)}</td>
                        <td className={`text-right px-4 py-2 font-medium ${stat.soldeNet >= 0 ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`} data-testid={`solde-${idx}`}>
                          {formatMontant(stat.soldeNet)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-amber-50 dark:bg-amber-950/20 border-t-2 border-border font-semibold" data-testid="annual-summary-row">
                      <td className="px-4 py-3">TOTAL ANNUEL</td>
                      <td className="text-right px-4 py-3 text-green-700 dark:text-green-400">{formatMontant(totalRevenus)}</td>
                      <td className="text-right px-4 py-3 text-red-700 dark:text-red-400">{formatMontant(totalDepenses)}</td>
                      <td className={`text-right px-4 py-3 ${totalSoldeNet >= 0 ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`} data-testid="total-solde-net">
                        {formatMontant(totalSoldeNet)}
                      </td>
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
