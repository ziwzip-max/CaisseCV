import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getMonthName, getCurrentMonthYear, formatMontant } from "@/lib/helpers";
import { exportTableToCSV, printTable } from "@/lib/export";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";
import { Button } from "@/components/ui/button";
import { BarChart3, TrendingUp, TrendingDown, DollarSign, ChevronLeft, ChevronRight, FileText, FileSpreadsheet, Package, CalendarDays, Wallet } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import type { Transaction, Colis } from "@shared/schema";

interface MonthlyStats {
  totalServices: number;
  totalVentes: number;
  revenusColis: number;
  totalRevenus: number;
  totalFactures: number;
  totalSalaires: number;
  totalDepenses: number;
  soldeNet: number;
}

export function TabStats() {
  const { month: curMonth, year: curYear } = getCurrentMonthYear();
  const [selMonth, setSelMonth] = useState(curMonth);
  const [selYear, setSelYear] = useState(curYear);

  const { data: stats, isLoading } = useQuery<MonthlyStats>({
    queryKey: ["/api/stats", selMonth, selYear],
  });

  const { data: transactions = [] } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: allColis = [] } = useQuery<Colis[]>({
    queryKey: ["/api/colis"],
  });

  const s = stats || { totalServices: 0, totalVentes: 0, revenusColis: 0, totalRevenus: 0, totalFactures: 0, totalSalaires: 0, totalDepenses: 0, soldeNet: 0 };

  const monthPrefix = `${selYear}-${String(selMonth + 1).padStart(2, "0")}`;
  const monthTransactions = transactions.filter(tx => tx.date.startsWith(monthPrefix));
  const monthColis = allColis.filter(c => c.date.startsWith(monthPrefix));

  const chartData = [
    { name: "Services", montant: s.totalServices, fill: "#1E3A6E" },
    { name: "Ventes", montant: s.totalVentes, fill: "#2A9D8F" },
    { name: "Colis", montant: s.revenusColis, fill: "#7C3AED" },
    { name: "Factures", montant: s.totalFactures, fill: "#C97D0A" },
    { name: "Salaires", montant: s.totalSalaires, fill: "#E76F51" },
  ];

  const goPrev = () => {
    if (selMonth === 0) {
      if (selYear > 2026) { setSelMonth(11); setSelYear(selYear - 1); }
    } else { setSelMonth(selMonth - 1); }
  };

  const goNext = () => {
    if (selMonth === 11) {
      if (selYear < 2030) { setSelMonth(0); setSelYear(selYear + 1); }
    } else { setSelMonth(selMonth + 1); }
  };

  const isPrevDisabled = selMonth === 0 && selYear <= 2026;
  const isNextDisabled = selMonth === 11 && selYear >= 2030;

  const maxRevenue = Math.max(s.totalServices, s.totalVentes, s.revenusColis, 1);
  const maxExpense = Math.max(s.totalFactures, s.totalSalaires, 1);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 className="w-5 h-5" />
          Statistiques — {getMonthName(selMonth)} {selYear}
        </h2>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => {
            const headers = ["Catégorie", "Montant (DT)"];
            const rows = [["Total Services", `${s.totalServices}`], ["Total Ventes", `${s.totalVentes}`], ["Revenus Colis Livrés", `${s.revenusColis}`], ["TOTAL REVENUS", `${s.totalRevenus}`], ["Total Factures", `${s.totalFactures}`], ["Total Salaires", `${s.totalSalaires}`], ["TOTAL DÉPENSES", `${s.totalDepenses}`]];
            const summary = [["SOLDE NET DU MOIS", `${s.soldeNet}`]];
            printTable(`Stats Mensuelles — ${getMonthName(selMonth)} ${selYear}`, headers, rows, summary, "");
          }} data-testid="button-export-pdf-stats">
            <FileText className="w-3.5 h-3.5 mr-1" />
            PDF
          </Button>
          <Button size="sm" variant="outline" onClick={() => {
            const headers = ["Catégorie", "Montant (DT)"];
            const rows = [["Total Services", `${s.totalServices}`], ["Total Ventes", `${s.totalVentes}`], ["Revenus Colis Livrés", `${s.revenusColis}`], ["TOTAL REVENUS", `${s.totalRevenus}`], ["Total Factures", `${s.totalFactures}`], ["Total Salaires", `${s.totalSalaires}`], ["TOTAL DÉPENSES", `${s.totalDepenses}`]];
            const summary = [["SOLDE NET DU MOIS", `${s.soldeNet}`]];
            exportTableToCSV(`Stats — ${getMonthName(selMonth)} ${selYear}`, headers, rows, summary, `registre_stats_${selMonth + 1}_${selYear}.csv`);
          }} data-testid="button-export-excel-stats">
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
            Excel
          </Button>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={goPrev} disabled={isPrevDisabled} data-testid="button-stats-prev">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Select value={String(selMonth)} onValueChange={(v) => setSelMonth(parseInt(v))}>
            <SelectTrigger className="w-[130px] h-8 text-xs" data-testid="select-stats-month"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => (
                <SelectItem key={i} value={String(i)}>{getMonthName(i)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(selYear)} onValueChange={(v) => setSelYear(parseInt(v))}>
            <SelectTrigger className="w-[90px] h-8 text-xs" data-testid="select-stats-year"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[2026, 2027, 2028, 2029, 2030].map(y => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={goNext} disabled={isNextDisabled} data-testid="button-stats-next">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Statistiques du Mois
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <SummaryBox icon={<TrendingUp className="w-4 h-4 text-blue-500" />} label="Services" value={s.totalServices} testId="stat-services" />
                <SummaryBox icon={<TrendingUp className="w-4 h-4 text-green-500" />} label="Ventes" value={s.totalVentes} testId="stat-ventes" />
                <SummaryBox icon={<Package className="w-4 h-4 text-purple-500" />} label="Colis" value={monthColis.length} isCount testId="stat-colis-count" />
                <SummaryBox icon={<CalendarDays className="w-4 h-4 text-orange-500" />} label="Transactions" value={monthTransactions.length} isCount testId="stat-tx-count" />
                <SummaryBox icon={<BarChart3 className="w-4 h-4 text-indigo-500" />} label="Factures" value={s.totalFactures} testId="stat-factures-total" />
                <SummaryBox icon={<Wallet className="w-4 h-4" style={{ color: '#C97D0A' }} />} label="Revenus Colis" value={s.revenusColis} testId="stat-revenus-colis" />
              </div>
            </CardContent>
          </Card>

          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-green-500" />
              Revenus
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Total Services" value={s.totalServices} color="blue" barPercent={(s.totalServices / maxRevenue) * 100} barColor="bg-blue-400 dark:bg-blue-500" />
              <StatCard label="Total Ventes" value={s.totalVentes} color="green" barPercent={(s.totalVentes / maxRevenue) * 100} barColor="bg-green-400 dark:bg-green-500" />
              <StatCard label="Revenus Colis Livrés" value={s.revenusColis} color="purple" barPercent={(s.revenusColis / maxRevenue) * 100} barColor="bg-purple-400 dark:bg-purple-500" />
              <StatCard label="TOTAL REVENUS" value={s.totalRevenus} color="amber" highlight />
            </div>
          </div>

          <Card data-testid="chart-stats-monthly">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Visualisation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value: number) => [`${value} DT`, "Montant"]} />
                  <Bar dataKey="montant" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-red-500" />
              Dépenses
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard label="Total Factures" value={s.totalFactures} color="orange" barPercent={(s.totalFactures / maxExpense) * 100} barColor="bg-orange-400 dark:bg-orange-500" />
              <StatCard label="Total Salaires" value={s.totalSalaires} color="pink" barPercent={(s.totalSalaires / maxExpense) * 100} barColor="bg-pink-400 dark:bg-pink-500" />
              <StatCard label="TOTAL DÉPENSES" value={s.totalDepenses} color="red" highlight />
            </div>
          </div>

          <Card className={`border-2 ${s.soldeNet >= 0 ? "border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-950/20" : "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/20"}`}>
            <CardContent className="py-6">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${s.soldeNet >= 0 ? "bg-green-500" : "bg-red-500"} text-white`}>
                  <DollarSign className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Solde Net du Mois</p>
                  <AnimatedSolde value={s.soldeNet} positive={s.soldeNet >= 0} />
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function AnimatedSolde({ value, positive }: { value: number; positive: boolean }) {
  const animated = useAnimatedCounter(value);
  return (
    <p className={`text-3xl font-bold ${positive ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`} data-testid="text-solde-net">
      {formatMontant(animated)}
    </p>
  );
}

function StatCard({ label, value, color, highlight, barPercent, barColor }: {
  label: string; value: number; color: string; highlight?: boolean;
  barPercent?: number; barColor?: string;
}) {
  const animated = useAnimatedCounter(value);

  const colors: Record<string, string> = {
    blue: "bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800",
    green: "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800",
    purple: "bg-purple-50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800",
    amber: "bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-800",
    orange: "bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800",
    pink: "bg-pink-50 dark:bg-pink-950/20 border-pink-200 dark:border-pink-800",
    red: "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800",
  };

  const textColors: Record<string, string> = {
    blue: "text-blue-700 dark:text-blue-400",
    green: "text-green-700 dark:text-green-400",
    purple: "text-purple-700 dark:text-purple-400",
    amber: "text-yellow-700 dark:text-yellow-400",
    orange: "text-orange-700 dark:text-orange-400",
    pink: "text-pink-700 dark:text-pink-400",
    red: "text-red-700 dark:text-red-400",
  };

  return (
    <div className={`p-4 rounded-lg border ${colors[color] || ""} ${highlight ? "ring-1 ring-offset-1 ring-yellow-300 dark:ring-yellow-700" : ""}`}>
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <p className={`text-xl font-bold ${textColors[color] || ""}`}>{formatMontant(animated)}</p>
      {barPercent !== undefined && barColor && (
        <div className="mt-2 h-1.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
          <div className={`h-full rounded-full progress-bar-animate ${barColor}`} style={{ width: `${Math.min(barPercent, 100)}%` }} />
        </div>
      )}
    </div>
  );
}

function SummaryBox({
  icon,
  label,
  value,
  isCount,
  testId,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  isCount?: boolean;
  testId: string;
}) {
  const animatedValue = useAnimatedCounter(value);

  return (
    <div className="p-3 rounded-lg border border-border bg-card/50 hover-elevate">
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
      <p className="text-xl font-bold text-foreground" data-testid={testId}>
        {isCount ? animatedValue : formatMontant(animatedValue)}
      </p>
    </div>
  );
}
