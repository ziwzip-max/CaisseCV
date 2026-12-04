import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getMonthName, getCurrentMonthYear, formatMontant, todayStr, yearOptions, fmtDT, parseMontant, toInputDT } from "@/lib/helpers";
import { useEmployee } from "@/lib/employee";
import { exportTableToCSV, printTable } from "@/lib/export";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  BarChart3, TrendingUp, TrendingDown, DollarSign, ChevronLeft, ChevronRight,
  FileText, FileSpreadsheet, Package, CalendarDays, Wallet, Briefcase, Plus,
  User, Pencil, Check, X,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import type { Transaction, Colis, Salaire, JournalDepense, SalaryConfig } from "@shared/schema";

interface MonthlyStats {
  totalServices: number;
  totalVentes: number;
  revenusColis: number;
  totalRevenus: number;
  totalFactures: number;
  totalSalaires: number;
  totalSorties?: number;
  totalDepenses: number;
  soldeNet: number;
}

function formatDateFR(dateStr: string) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}


function getDaysInMonth(year: number, month: number): string[] {
  const num = new Date(year, month + 1, 0).getDate();
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  return Array.from({ length: num }, (_, i) => `${prefix}-${String(i + 1).padStart(2, "0")}`);
}

export function TabStats() {
  const { month: curMonth, year: curYear } = getCurrentMonthYear();
  const [selMonth, setSelMonth] = useState(curMonth);
  const [selYear, setSelYear] = useState(curYear);
  const { isAdmin, user } = useAuth();

  const { data: stats, isLoading } = useQuery<MonthlyStats>({
    queryKey: ["/api/stats", selMonth, selYear],
  });

  const { data: transactions = [] } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: allColis = [] } = useQuery<Colis[]>({
    queryKey: ["/api/colis"],
  });

  const { data: allSalaires = [] } = useQuery<Salaire[]>({
    queryKey: ["/api/salaires"],
  });

  const { data: journalDepenses = [] } = useQuery<JournalDepense[]>({
    queryKey: ["/api/journal-depenses"],
  });

  const s = stats || { totalServices: 0, totalVentes: 0, revenusColis: 0, totalRevenus: 0, totalFactures: 0, totalSalaires: 0, totalDepenses: 0, soldeNet: 0 };

  const monthPrefix = `${selYear}-${String(selMonth + 1).padStart(2, "0")}`;
  const monthTransactions = transactions.filter(tx => tx.date.startsWith(monthPrefix));
  const monthColis = allColis.filter(c => c.date.startsWith(monthPrefix));
  const { employe: employeFilter } = useEmployee();
  const monthSalaires = allSalaires.filter(sal => sal.date.startsWith(monthPrefix) && sal.employe === employeFilter);
  const totalMonthSalaires = monthSalaires.reduce((sum, sal) => sum + sal.montant, 0);

  const chartData = [
    { name: "Services", montant: s.totalServices, fill: "#1E3A6E" },
    { name: "Ventes", montant: s.totalVentes, fill: "#2A9D8F" },
    { name: "Colis", montant: s.revenusColis, fill: "#7C3AED" },
    { name: "Factures", montant: s.totalFactures, fill: "#C97D0A" },
    { name: "Salaires", montant: s.totalSalaires, fill: "#E76F51" },
    { name: "Sorties", montant: s.totalSorties ?? 0, fill: "#B91C1C" },
  ];

  const goPrev = () => {
    if (selMonth === 0) {
      if (selYear > yearOptions()[0]) { setSelMonth(11); setSelYear(selYear - 1); }
    } else { setSelMonth(selMonth - 1); }
  };

  const goNext = () => {
    if (selMonth === 11) {
      if (selYear < yearOptions().at(-1)!) { setSelMonth(0); setSelYear(selYear + 1); }
    } else { setSelMonth(selMonth + 1); }
  };

  const isPrevDisabled = selMonth === 0 && selYear <= yearOptions()[0];
  const isNextDisabled = selMonth === 11 && selYear >= yearOptions().at(-1)!;

  const maxRevenue = Math.max(s.totalServices, s.totalVentes, s.revenusColis, 1);
  const maxExpense = Math.max(s.totalFactures, s.totalSalaires, s.totalSorties ?? 0, 1);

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
            const rows = [["Total Services", fmtDT(s.totalServices)], ["Total Ventes", fmtDT(s.totalVentes)], ["Revenus Colis Livrés", fmtDT(s.revenusColis)], ["TOTAL REVENUS", fmtDT(s.totalRevenus)], ["Total Factures", fmtDT(s.totalFactures)], ["Total Salaires", fmtDT(s.totalSalaires)], ["Sorties de caisse", fmtDT(s.totalSorties ?? 0)], ["TOTAL DÉPENSES", fmtDT(s.totalDepenses)]];
            const summary = [["SOLDE NET DU MOIS", fmtDT(s.soldeNet)]];
            printTable(`Stats Mensuelles — ${getMonthName(selMonth)} ${selYear}`, headers, rows, summary, "");
          }} data-testid="button-export-pdf-stats">
            <FileText className="w-3.5 h-3.5 mr-1" />
            PDF
          </Button>
          <Button size="sm" variant="outline" onClick={() => {
            const headers = ["Catégorie", "Montant (DT)"];
            const rows = [["Total Services", fmtDT(s.totalServices)], ["Total Ventes", fmtDT(s.totalVentes)], ["Revenus Colis Livrés", fmtDT(s.revenusColis)], ["TOTAL REVENUS", fmtDT(s.totalRevenus)], ["Total Factures", fmtDT(s.totalFactures)], ["Total Salaires", fmtDT(s.totalSalaires)], ["Sorties de caisse", fmtDT(s.totalSorties ?? 0)], ["TOTAL DÉPENSES", fmtDT(s.totalDepenses)]];
            const summary = [["SOLDE NET DU MOIS", fmtDT(s.soldeNet)]];
            exportTableToCSV(`Stats — ${getMonthName(selMonth)} ${selYear}`, headers, rows, summary, `registre_stats_${selMonth + 1}_${selYear}.csv`);
          }} data-testid="button-export-excel-stats">
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
            Excel
          </Button>
          <Button variant="outline" size="icon" className="h-10 w-10" aria-label="Mois précédent" onClick={goPrev} disabled={isPrevDisabled} data-testid="button-stats-prev">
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
              {yearOptions().map(y => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" className="h-10 w-10" aria-label="Mois suivant" onClick={goNext} disabled={isNextDisabled} data-testid="button-stats-next">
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
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => String(Math.round(v / 1000))} />
                  <Tooltip formatter={(value: number) => [formatMontant(value), "Montant"]} />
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Total Factures" value={s.totalFactures} color="orange" barPercent={(s.totalFactures / maxExpense) * 100} barColor="bg-orange-400 dark:bg-orange-500" />
              <StatCard label="Total Salaires" value={s.totalSalaires} color="pink" barPercent={(s.totalSalaires / maxExpense) * 100} barColor="bg-pink-400 dark:bg-pink-500" />
              <StatCard label="Sorties de caisse" value={s.totalSorties ?? 0} color="red" barPercent={((s.totalSorties ?? 0) / maxExpense) * 100} barColor="bg-red-400 dark:bg-red-500" />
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

          <DailyTable
            monthTransactions={monthTransactions}
            journalDepenses={journalDepenses}
            monthPrefix={monthPrefix}
            selMonth={selMonth}
            selYear={selYear}
          />

          <AcomptesSection
            employe={employeFilter}
            monthSalaires={monthSalaires}
            totalMonthSalaires={totalMonthSalaires}
            selMonth={selMonth}
            selYear={selYear}
          />
        </>
      )}
    </div>
  );
}

function DailyTable({
  monthTransactions, journalDepenses, monthPrefix, selMonth, selYear,
}: {
  monthTransactions: Transaction[];
  journalDepenses: JournalDepense[];
  monthPrefix: string;
  selMonth: number;
  selYear: number;
}) {
  const { toast } = useToast();
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [editMontant, setEditMontant] = useState("");
  const [editNote, setEditNote] = useState("");

  const depenseMutation = useMutation({
    mutationFn: (data: { date: string; montant: number; note: string }) =>
      apiRequest("PUT", "/api/journal-depenses", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/journal-depenses"] });
      setEditingDate(null);
      toast({ title: "Dépense enregistrée" });
    },
    onError: (error: Error) => toast({ title: "Erreur", description: error.message, variant: "destructive" }),
  });

  const days = getDaysInMonth(selYear, selMonth);

  const txByDay = new Map<string, Transaction[]>();
  for (const tx of monthTransactions) {
    const d = tx.date.slice(0, 10);
    if (!txByDay.has(d)) txByDay.set(d, []);
    txByDay.get(d)!.push(tx);
  }

  const depenseByDay = new Map<string, JournalDepense>();
  for (const jd of journalDepenses) {
    if (jd.date.startsWith(monthPrefix)) {
      depenseByDay.set(jd.date, jd);
    }
  }

  const startEdit = (d: string) => {
    const existing = depenseByDay.get(d);
    setEditingDate(d);
    setEditMontant(existing ? toInputDT(existing.montant) : "");
    setEditNote(existing ? existing.note : "");
  };

  const saveEdit = () => {
    if (!editingDate) return;
    const m = editMontant.trim() ? parseMontant(editMontant) : 0;
    if (Number.isNaN(m)) return;
    depenseMutation.mutate({ date: editingDate, montant: m, note: editNote });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <CalendarDays className="w-4 h-4" />
          Détail Journalier — {getMonthName(selMonth)} {selYear}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left px-4 py-2 font-medium">Date</th>
                <th className="text-right px-4 py-2 font-medium">Services (DT)</th>
                <th className="text-right px-4 py-2 font-medium">Ventes (DT)</th>
                <th className="text-right px-4 py-2 font-medium">Dépense (DT)</th>
                <th className="text-left px-4 py-2 font-medium">Note</th>
                <th className="text-right px-4 py-2 font-medium">Net (DT)</th>
                <th className="text-center px-4 py-2 font-medium w-16">Action</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => {
                const txs = txByDay.get(d) || [];
                const services = txs.filter(tx => tx.type === "Services").reduce((sum, tx) => sum + tx.montant, 0);
                const ventes = txs.filter(tx => tx.type === "Ventes").reduce((sum, tx) => sum + tx.montant, 0);
                const dep = depenseByDay.get(d);
                const depMontant = dep?.montant ?? 0;
                const sorties = -txs.filter(tx => tx.type === "Sortie").reduce((sum, tx) => sum + tx.montant, 0);
                const net = services + ventes - depMontant - sorties;
                const isEditing = editingDate === d;
                const hasActivity = services > 0 || ventes > 0 || depMontant > 0 || sorties > 0;

                return (
                  <tr key={d} className={`border-b last:border-b-0 ${hasActivity ? "hover:bg-muted/30" : "opacity-50"}`}>
                    <td className="px-4 py-2 font-medium">{formatDateFR(d)}</td>
                    <td className="px-4 py-2 text-right text-blue-700 dark:text-blue-400">
                      {services > 0 ? formatMontant(services) : "—"}
                    </td>
                    <td className="px-4 py-2 text-right text-green-700 dark:text-green-400">
                      {ventes > 0 ? formatMontant(ventes) : "—"}
                    </td>
                    {isEditing ? (
                      <>
                        <td className="px-4 py-1">
                          <Input
                            type="number"
                            min="0"
                            step="0.001"
                            inputMode="decimal"
                            value={editMontant}
                            onChange={(e) => setEditMontant(e.target.value)}
                            className="h-7 text-xs w-24 text-right ml-auto"
                            data-testid={`input-depense-montant-${d}`}
                          />
                        </td>
                        <td className="px-4 py-1">
                          <Input
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Note..."
                            className="h-7 text-xs"
                            data-testid={`input-depense-note-${d}`}
                          />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <span className={`font-medium ${net >= 0 ? "text-foreground" : "text-red-600 dark:text-red-400"}`}>
                            {formatMontant(net)}
                          </span>
                        </td>
                        <td className="px-4 py-1 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-9 w-9"
                              onClick={saveEdit}
                              aria-label="Enregistrer la dépense"
                              disabled={depenseMutation.isPending}
                              data-testid={`button-save-depense-${d}`}
                            >
                              <Check className="w-3.5 h-3.5 text-green-600" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-9 w-9"
                              onClick={() => setEditingDate(null)}
                              aria-label="Annuler"
                              data-testid={`button-cancel-depense-${d}`}
                            >
                              <X className="w-3.5 h-3.5 text-muted-foreground" />
                            </Button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-2 text-right text-orange-600 dark:text-orange-400">
                          {depMontant > 0 ? formatMontant(depMontant) : "—"}
                        </td>
                        <td className="px-4 py-2 text-xs text-muted-foreground italic">
                          {dep?.note || ""}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <span className={`font-medium ${net >= 0 ? "text-foreground" : "text-red-600 dark:text-red-400"}`}>
                            {hasActivity ? formatMontant(net) : "—"}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-center">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-9 w-9"
                            onClick={() => startEdit(d)}
                            aria-label={`Modifier la dépense du ${formatDateFR(d)}`}
                            data-testid={`button-edit-depense-${d}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function AcomptesSection({
  employe, monthSalaires, totalMonthSalaires, selMonth, selYear,
}: {
  employe: string;
  monthSalaires: Salaire[];
  totalMonthSalaires: number;
  selMonth: number;
  selYear: number;
}) {
  const { toast } = useToast();
  const [date, setDate] = useState(todayStr());
  const [motif, setMotif] = useState("");
  const [montant, setMontant] = useState("");

  const { data: salaryConfigs = [] } = useQuery<SalaryConfig[]>({
    queryKey: ["/api/salary-config"],
  });

  const currentSalary = salaryConfigs.find(sc => sc.employe === employe)?.salaireMensuel || 0;
  const remainingSalary = currentSalary - totalMonthSalaires;

  const addMutation = useMutation({
    mutationFn: (data: { date: string; motif: string; montant: number; employe: string; saisieParEmploye: boolean }) =>
      apiRequest("POST", "/api/salaires", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/salaires"] });
      setMotif(""); setMontant("");
      toast({ title: "Acompte ajouté", description: "Votre acompte a été enregistré avec succès." });
    },
    onError: (error: Error) => toast({ title: "Erreur", description: error.message, variant: "destructive" }),
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const m = parseMontant(montant);
    if (!(m > 0)) return;
    addMutation.mutate({ date, motif, montant: m, employe, saisieParEmploye: true });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Briefcase className="w-4 h-4" />
          Suivi des Acomptes — <span className="capitalize">{employe}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm space-y-2 p-3 bg-muted/40 rounded-md border">
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Salaire mensuel :</span>
            <span className="font-medium">{formatMontant(currentSalary)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Acomptes versés ce mois :</span>
            <span className="font-medium">{formatMontant(totalMonthSalaires)}</span>
          </div>
          <div className="flex justify-between items-center pt-2 border-t">
            <span className="text-muted-foreground">Reste à percevoir :</span>
            <span className={`font-bold ${remainingSalary >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
              {formatMontant(remainingSalary)}
            </span>
          </div>
        </div>

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div className="space-y-1">
            <Label className="text-xs">Date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-emp-acompte-date" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Motif</Label>
            <Input value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex : Acompte semaine 1" required data-testid="input-emp-acompte-motif" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Montant (DT)</Label>
            <Input type="number" min="0.001" step="0.001" inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} required data-testid="input-emp-acompte-montant" />
          </div>
          <Button type="submit" className="bg-primary text-primary-foreground" disabled={addMutation.isPending} data-testid="button-emp-add-acompte">
            <Plus className="w-4 h-4 mr-1" />
            Ajouter
          </Button>
        </form>

        {monthSalaires.length === 0 ? (
          <p className="text-center text-muted-foreground py-4 text-sm">Aucun acompte pour {getMonthName(selMonth)} {selYear}</p>
        ) : (
          <div className="overflow-x-auto -mx-6">
            <table className="w-full min-w-[450px] text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left px-4 py-2 font-medium">Date</th>
                  <th className="text-left px-4 py-2 font-medium">Motif</th>
                  <th className="text-right px-4 py-2 font-medium">Montant (DT)</th>
                  <th className="text-center px-4 py-2 font-medium w-10"></th>
                </tr>
              </thead>
              <tbody>
                {monthSalaires.map((sal) => (
                  <tr key={sal.id} className="border-b last:border-b-0" data-testid={`row-acompte-${sal.id}`}>
                    <td className="px-4 py-2.5">{formatDateFR(sal.date)}</td>
                    <td className="px-4 py-2.5">{sal.motif}</td>
                    <td className="px-4 py-2.5 text-right font-medium tabular-nums whitespace-nowrap">{formatMontant(sal.montant)}</td>
                    <td className="px-4 py-2.5 text-center">
                      {sal.saisieParEmploye && (
                        <span title="Saisi par l'employé">
                          <User className="w-3.5 h-3.5 text-blue-500 inline" />
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="p-3 rounded-lg bg-muted/50 border text-sm">
          <span className="text-muted-foreground">Total acomptes versés ce mois : </span>
          <span className="font-bold" data-testid="text-emp-total-acomptes">{formatMontant(totalMonthSalaires)}</span>
        </div>
      </CardContent>
    </Card>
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
