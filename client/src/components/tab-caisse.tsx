import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { todayStr, formatDateFR, formatMontant } from "@/lib/helpers";
import { exportTableToCSV, printTable } from "@/lib/export";
import {
  Plus, Trash2, Wallet, RotateCcw, TrendingUp, TrendingDown, Calculator,
  BarChart3, CalendarDays, AlertTriangle, CalendarIcon, Wrench, ShoppingBag,
  FileText, FileSpreadsheet, StickyNote, ArrowUpDown, ArrowUp, ArrowDown,
  ChevronLeft, ChevronRight, Package, CreditCard, Upload
} from "lucide-react";
import { useUndoDelete } from "@/hooks/use-undo-delete";
import type { Transaction } from "@shared/schema";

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

type SortKey = "date" | "type" | "montant";
type SortDir = "asc" | "desc";

const ROWS_PER_PAGE = 20;

export function TabCaisse() {
  const { isAdmin, user } = useAuth();
  const { toast } = useToast();
  const [date, setDate] = useState(todayStr());
  const [montantServices, setMontantServices] = useState("");
  const [montantVentes, setMontantVentes] = useState("");
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [balancePulse, setBalancePulse] = useState(false);
  const [stickyContent, setStickyContent] = useState("");
  const stickyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevBalanceRef = useRef<number | null>(null);

  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);

  const [showImportModal, setShowImportModal] = useState(false);
  const [csvPreview, setCsvPreview] = useState<any[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: transactions = [], isLoading: txLoading } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: balance = 0 } = useQuery<number>({
    queryKey: ["/api/caisse/balance"],
  });

  const { data: pendingColis = [] } = useQuery<any[]>({
    queryKey: ["/api/colis"],
  });

  const animatedBalance = useAnimatedCounter(balance, 800);

  useEffect(() => {
    if (prevBalanceRef.current !== null && prevBalanceRef.current !== balance) {
      setBalancePulse(true);
      const timer = setTimeout(() => setBalancePulse(false), 600);
      return () => clearTimeout(timer);
    }
    prevBalanceRef.current = balance;
  }, [balance]);

  const now = new Date();
  const curMonth = now.getMonth();
  const curYear = now.getFullYear();

  const { data: stats } = useQuery<MonthlyStats>({
    queryKey: ["/api/stats", curMonth, curYear],
  });

  const { data: stickyData } = useQuery<{ content: string }>({
    queryKey: ["/api/sticky-note"],
  });

  useEffect(() => {
    if (stickyData?.content !== undefined) {
      setStickyContent(stickyData.content);
    }
  }, [stickyData]);

  const saveStickyMutation = useMutation({
    mutationFn: async (content: string) => {
      await apiRequest("PUT", "/api/sticky-note", { content });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sticky-note"] });
    },
  });

  const handleStickyChange = useCallback((value: string) => {
    setStickyContent(value);
    if (stickyTimerRef.current) clearTimeout(stickyTimerRef.current);
    stickyTimerRef.current = setTimeout(() => {
      saveStickyMutation.mutate(value);
    }, 800);
  }, [saveStickyMutation]);

  const s = stats || { totalServices: 0, totalVentes: 0, revenusColis: 0, totalRevenus: 0, totalFactures: 0, totalSalaires: 0, totalDepenses: 0, soldeNet: 0 };

  const todayTxs = transactions.filter(t => t.date === todayStr());
  const todayRevenue = todayTxs.reduce((sum, t) => sum + t.montant, 0);
  const pendingColisCount = (pendingColis as any[]).filter((c: any) => c.etat === "En cours").length;

  const nbTransactions = transactions.length;
  const uniqueDays = new Set(transactions.map(t => t.date)).size;
  const moyenneJour = uniqueDays > 0 ? Math.round((s.totalServices + s.totalVentes) / uniqueDays) : 0;
  const maxRevDep = Math.max(s.totalRevenus, s.totalDepenses, 1);

  const filteredAndSorted = useMemo(() => {
    let filtered = [...transactions];
    if (filterDateFrom) filtered = filtered.filter(t => t.date >= filterDateFrom);
    if (filterDateTo) filtered = filtered.filter(t => t.date <= filterDateTo);
    if (filterType !== "all") filtered = filtered.filter(t => t.type === filterType);

    filtered.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "date") cmp = a.date.localeCompare(b.date);
      else if (sortKey === "type") cmp = a.type.localeCompare(b.type);
      else if (sortKey === "montant") cmp = a.montant - b.montant;
      return sortDir === "asc" ? cmp : -cmp;
    });
    return filtered;
  }, [transactions, filterDateFrom, filterDateTo, filterType, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / ROWS_PER_PAGE));
  const paginatedTx = filteredAndSorted.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE);

  useEffect(() => { setPage(1); }, [filterDateFrom, filterDateTo, filterType, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("desc"); }
  };

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <ArrowUpDown className="w-3 h-3 ml-1 opacity-30" />;
    return sortDir === "asc" ? <ArrowUp className="w-3 h-3 ml-1" /> : <ArrowDown className="w-3 h-3 ml-1" />;
  };

  const addMutation = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/transactions", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      setMontantServices("");
      setMontantVentes("");
      toast({ title: "Revenu ajouté avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de l'ajout", variant: "destructive" }),
  });

  const { deleteWithUndo: undoDeleteTx } = useUndoDelete({
    endpoint: "/api/transactions",
    invalidateKeys: ["/api/transactions", "/api/caisse/balance", "/api/stats"],
    entityName: "Transaction",
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/caisse/reset");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
      setShowResetModal(false);
      setResetConfirmText("");
      toast({ title: "Caisse vidée avec succès" });
    },
    onError: () => toast({ title: "Erreur", variant: "destructive" }),
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const ms = parseInt(montantServices) || 0;
    const mv = parseInt(montantVentes) || 0;
    if (ms < 1 && mv < 1) return;

    const promises: Promise<any>[] = [];
    if (ms >= 1) {
      promises.push(apiRequest("POST", "/api/transactions", { date, type: "Services", description: "Services", montant: ms, createdBy: user?.username || "" }));
    }
    if (mv >= 1) {
      promises.push(apiRequest("POST", "/api/transactions", { date, type: "Ventes", description: "Ventes", montant: mv, createdBy: user?.username || "" }));
    }
    Promise.all(promises).then(() => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      setMontantServices("");
      setMontantVentes("");
      toast({ title: "Revenus ajoutés avec succès" });
    }).catch(() => toast({ title: "Erreur lors de l'ajout", variant: "destructive" }));
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const { parseCSV } = await import("@/lib/csv-parser");
      const text = ev.target?.result as string;
      const parsed = parseCSV(text);
      if (parsed.length < 2) { setCsvErrors(["Le fichier est vide ou ne contient qu'un en-tête"]); return; }
      const rows: any[] = [];
      const errors: string[] = [];
      for (let i = 1; i < parsed.length; i++) {
        const cols = parsed[i];
        if (cols.length < 3) { errors.push(`Ligne ${i + 1}: pas assez de colonnes`); continue; }
        const [d, type, montantStr] = cols;
        const montant = parseInt(montantStr);
        if (!d.match(/^\d{4}-\d{2}-\d{2}$/)) { errors.push(`Ligne ${i + 1}: date invalide (${d})`); continue; }
        if (!["Services", "Ventes"].includes(type)) { errors.push(`Ligne ${i + 1}: type invalide (${type})`); continue; }
        if (isNaN(montant) || montant < 1) { errors.push(`Ligne ${i + 1}: montant invalide`); continue; }
        rows.push({ date: d, type, description: type, montant, createdBy: user?.username || "import" });
      }
      setCsvPreview(rows);
      setCsvErrors(errors);
      setShowImportModal(true);
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const importMutation = useMutation({
    mutationFn: async (data: any[]) => {
      await apiRequest("POST", "/api/transactions/bulk", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      setShowImportModal(false);
      setCsvPreview([]);
      setCsvErrors([]);
      toast({ title: `${csvPreview.length} transactions importées avec succès` });
    },
    onError: () => toast({ title: "Erreur lors de l'import", variant: "destructive" }),
  });

  const exportPDF = () => {
    const headers = ["Date", "Type", "Montant (DT)"];
    const rows = filteredAndSorted.map(tx => [formatDateFR(tx.date), tx.type, `${tx.montant}`]);
    const summary = [["", "Solde de la Caisse", `${balance} DT`]];
    printTable("Registre de Caisse — Transactions", headers, rows, summary, user?.username || "");
  };

  const exportExcel = () => {
    const headers = ["Date", "Type", "Montant (DT)"];
    const rows = filteredAndSorted.map(tx => [formatDateFR(tx.date), tx.type, `${tx.montant}`]);
    const summary = [["", "Solde de la Caisse", `${balance} DT`]];
    exportTableToCSV("Registre de Caisse — Transactions", headers, rows, summary, "registre_caisse.csv");
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Wallet className="w-5 h-5" />
          Caisse
        </h2>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <>
              <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleCsvFile} />
              <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} data-testid="button-import-csv-caisse">
                <Upload className="w-3.5 h-3.5 mr-1" />
                Importer CSV
              </Button>
            </>
          )}
          <Button size="sm" variant="outline" onClick={exportPDF} data-testid="button-export-pdf-caisse">
            <FileText className="w-3.5 h-3.5 mr-1" />
            PDF
          </Button>
          <Button size="sm" variant="outline" onClick={exportExcel} data-testid="button-export-excel-caisse">
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
            Excel
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SummaryCard icon={<TrendingUp className="w-4 h-4 text-green-500" />} label="Revenus aujourd'hui" value={todayRevenue} color="green" />
        <SummaryCard icon={<TrendingDown className="w-4 h-4 text-red-500" />} label="Dépenses du mois" value={s.totalDepenses} color="red" />
        <SummaryCard icon={<Package className="w-4 h-4 text-blue-500" />} label="Colis en attente" value={pendingColisCount} color="blue" isCount />
        <SummaryCard icon={<CreditCard className="w-4 h-4 text-amber-500" />} label="Solde actuel" value={balance} color="amber" />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Ajouter les Revenus du Jour
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5 text-amber-500" />
                Date
              </Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-tx-date" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-blue-500" />
                Services (DT)
              </Label>
              <Input type="number" min="0" value={montantServices} onChange={(e) => setMontantServices(e.target.value)} placeholder="0" data-testid="input-tx-services" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-green-500" />
                Ventes (DT)
              </Label>
              <Input type="number" min="0" value={montantVentes} onChange={(e) => setMontantVentes(e.target.value)} placeholder="0" data-testid="input-tx-ventes" />
            </div>
            <Button type="submit" className="bg-amber-500 text-white" disabled={addMutation.isPending} data-testid="button-add-tx">
              <Plus className="w-4 h-4 mr-1" />
              Enregistrer
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="relative overflow-hidden border-2 border-amber-300 dark:border-amber-700">
        <div className="absolute inset-0 bg-gradient-to-br from-amber-100 via-orange-50 to-yellow-100 dark:from-amber-950/40 dark:via-orange-950/20 dark:to-yellow-950/30" />
        <div className="absolute inset-0 balance-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent dark:via-white/5" />
        <CardContent className="py-6 relative">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-lg">
                <Wallet className="w-7 h-7" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground font-medium">Solde de la Caisse</p>
                <p
                  className={`text-4xl font-extrabold text-foreground tracking-tight ${balancePulse ? "animate-balance-pulse" : ""}`}
                  data-testid="text-balance"
                >
                  {formatMontant(animatedBalance)}
                </p>
              </div>
            </div>
            {isAdmin && (
              <Button variant="destructive" onClick={() => setShowResetModal(true)} data-testid="button-reset-caisse">
                <RotateCcw className="w-4 h-4 mr-1" />
                Vider la Caisse
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            Statistiques du Mois
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <StatMiniCard icon={<TrendingUp className="w-3.5 h-3.5 text-green-500" />} label="Revenus totaux" value={s.totalRevenus} color="green" barPercent={(s.totalRevenus / maxRevDep) * 100} barColor="bg-green-400 dark:bg-green-500" testId="text-stat-revenus" />
            <StatMiniCard icon={<TrendingDown className="w-3.5 h-3.5 text-red-500" />} label="Dépenses totales" value={s.totalDepenses} color="red" barPercent={(s.totalDepenses / maxRevDep) * 100} barColor="bg-red-400 dark:bg-red-500" testId="text-stat-depenses" />
            <StatMiniCard icon={<Calculator className="w-3.5 h-3.5 text-amber-500" />} label="Bénéfice net" value={s.soldeNet} color={s.soldeNet >= 0 ? "emerald" : "orange"} testId="text-stat-benefice" />
            <StatMiniCard icon={<BarChart3 className="w-3.5 h-3.5 text-blue-500" />} label="Nb transactions" value={nbTransactions} color="blue" isCount testId="text-stat-nb-tx" />
            <StatMiniCard icon={<CalendarDays className="w-3.5 h-3.5 text-purple-500" />} label="Moyenne/jour" value={moyenneJour} color="purple" testId="text-stat-moyenne" />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Historique des Transactions</CardTitle>
            <div className="flex flex-wrap gap-2 mt-2">
              <Input type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} className="w-[130px] h-7 text-xs" placeholder="Du" />
              <Input type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} className="w-[130px] h-7 text-xs" placeholder="Au" />
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-[110px] h-7 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  <SelectItem value="Services">Services</SelectItem>
                  <SelectItem value="Ventes">Ventes</SelectItem>
                </SelectContent>
              </Select>
              {(filterDateFrom || filterDateTo || filterType !== "all") && (
                <Button size="sm" variant="ghost" className="h-7 text-xs px-2" onClick={() => { setFilterDateFrom(""); setFilterDateTo(""); setFilterType("all"); }}>
                  Effacer
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {txLoading ? (
              <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" /></div>
            ) : filteredAndSorted.length === 0 ? (
              <div className="text-center py-8">
                <Wallet className="w-10 h-10 mx-auto text-muted-foreground/30 mb-2" />
                <p className="text-muted-foreground text-sm">Aucune transaction</p>
                {(filterDateFrom || filterDateTo || filterType !== "all") && (
                  <p className="text-xs text-muted-foreground mt-1">Essayez de modifier les filtres</p>
                )}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto -mx-6 max-h-[420px] overflow-y-auto">
                  <table className="w-full min-w-[400px] text-sm">
                    <thead className="sticky top-0 bg-background z-10">
                      <tr className="border-b bg-muted/50">
                        <th className="text-left px-4 py-2 font-medium cursor-pointer select-none" onClick={() => handleSort("date")}>
                          <span className="flex items-center">Date <SortIcon col="date" /></span>
                        </th>
                        <th className="text-left px-4 py-2 font-medium cursor-pointer select-none" onClick={() => handleSort("type")}>
                          <span className="flex items-center">Type <SortIcon col="type" /></span>
                        </th>
                        <th className="text-right px-4 py-2 font-medium cursor-pointer select-none" onClick={() => handleSort("montant")}>
                          <span className="flex items-center justify-end">Montant (DT) <SortIcon col="montant" /></span>
                        </th>
                        {isAdmin && <th className="text-center px-4 py-2 font-medium">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedTx.map((tx) => (
                        <tr key={tx.id} className="border-b last:border-b-0">
                          <td className="px-4 py-2.5">{formatDateFR(tx.date)}</td>
                          <td className="px-4 py-2.5">
                            <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${tx.type === "Services" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"}`}>
                              {tx.type}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium">{tx.montant} DT</td>
                          {isAdmin && (
                            <td className="px-4 py-2.5 text-center">
                              <Button size="icon" variant="ghost" onClick={() => undoDeleteTx(tx.id, tx)} data-testid={`button-delete-tx-${tx.id}`}>
                                <Trash2 className="w-3.5 h-3.5 text-destructive" />
                              </Button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center justify-between mt-3 pt-3 border-t text-xs text-muted-foreground">
                    <span>{filteredAndSorted.length} transactions</span>
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </Button>
                      <span className="px-2">Page {page} / {totalPages}</span>
                      <Button size="icon" variant="ghost" className="h-7 w-7" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <div
          className="lg:col-span-2 rounded-lg shadow-md overflow-hidden self-start lg:sticky lg:top-32"
          data-testid="postit-notes"
        >
          <div className="bg-amber-300 dark:bg-amber-600 px-3 py-2.5 flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-amber-900 dark:text-amber-100" />
            <span className="text-sm font-bold text-amber-900 dark:text-amber-100">Notes</span>
            {saveStickyMutation.isPending && (
              <span className="text-[10px] text-amber-700 dark:text-amber-200 ml-auto">Sauvegarde...</span>
            )}
          </div>
          <div className="bg-amber-100 dark:bg-amber-950 border border-t-0 border-amber-300 dark:border-amber-700">
            <textarea
              value={stickyContent}
              onChange={(e) => handleStickyChange(e.target.value)}
              placeholder="Écrire vos notes ici..."
              className="w-full h-[360px] p-3 text-sm bg-transparent text-amber-900 dark:text-amber-100 placeholder:text-amber-400 dark:placeholder:text-amber-600 focus:outline-none resize-none"
              data-testid="input-sticky-note"
            />
          </div>
        </div>
      </div>

      <Dialog open={showResetModal} onOpenChange={(open) => { setShowResetModal(open); if (!open) setResetConfirmText(""); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Vider la Caisse
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Êtes-vous sûr de vouloir vider la caisse ?
              Le solde actuel de <strong className="text-foreground">{formatMontant(balance)}</strong> sera remis à 0.
              Les données historiques sont conservées.
            </p>
            <div className="space-y-1.5">
              <Label className="text-xs">Tapez <strong>VIDER</strong> pour confirmer</Label>
              <Input
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="VIDER"
                className="font-mono"
                data-testid="input-reset-confirm"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => { setShowResetModal(false); setResetConfirmText(""); }}>Annuler</Button>
            <Button
              variant="destructive"
              onClick={() => resetMutation.mutate()}
              disabled={resetMutation.isPending || resetConfirmText !== "VIDER"}
              data-testid="button-confirm-reset"
            >
              {resetMutation.isPending ? "Remise à zéro..." : "Confirmer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showImportModal} onOpenChange={setShowImportModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Importer des Transactions
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Format attendu : <code>date,type,montant</code> (ex: 2026-02-27,Services,50)
            </p>
            {csvErrors.length > 0 && (
              <div className="p-2 rounded bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-400 max-h-24 overflow-y-auto">
                {csvErrors.map((err, i) => <div key={i}>{err}</div>)}
              </div>
            )}
            {csvPreview.length > 0 && (
              <div className="overflow-x-auto max-h-48 border rounded">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted">
                    <tr><th className="px-2 py-1 text-left">Date</th><th className="px-2 py-1 text-left">Type</th><th className="px-2 py-1 text-right">Montant</th></tr>
                  </thead>
                  <tbody>
                    {csvPreview.slice(0, 10).map((row, i) => (
                      <tr key={i} className="border-t"><td className="px-2 py-1">{row.date}</td><td className="px-2 py-1">{row.type}</td><td className="px-2 py-1 text-right">{row.montant} DT</td></tr>
                    ))}
                    {csvPreview.length > 10 && <tr><td colSpan={3} className="px-2 py-1 text-center text-muted-foreground">...et {csvPreview.length - 10} autres lignes</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-sm font-medium">{csvPreview.length} transactions prêtes à importer</p>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => setShowImportModal(false)}>Annuler</Button>
            <Button className="bg-amber-500 text-white" onClick={() => importMutation.mutate(csvPreview)} disabled={csvPreview.length === 0 || importMutation.isPending}>
              {importMutation.isPending ? "Importation..." : `Importer ${csvPreview.length} transactions`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryCard({ icon, label, value, color, isCount }: {
  icon: React.ReactNode; label: string; value: number; color: string; isCount?: boolean;
}) {
  const animatedValue = useAnimatedCounter(value);
  const bgColors: Record<string, string> = {
    green: "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800",
    red: "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800",
    blue: "bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800",
    amber: "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800",
  };
  const txtColors: Record<string, string> = {
    green: "text-green-700 dark:text-green-400",
    red: "text-red-700 dark:text-red-400",
    blue: "text-blue-700 dark:text-blue-400",
    amber: "text-amber-700 dark:text-amber-400",
  };
  return (
    <div className={`p-3 rounded-lg border ${bgColors[color] || ""}`}>
      <div className="flex items-center gap-1.5 mb-1">{icon}<p className="text-xs text-muted-foreground">{label}</p></div>
      <p className={`text-xl font-bold ${txtColors[color] || ""}`}>{isCount ? animatedValue : formatMontant(animatedValue)}</p>
    </div>
  );
}

function StatMiniCard({ icon, label, value, color, barPercent, barColor, isCount, testId }: {
  icon: React.ReactNode; label: string; value: number; color: string;
  barPercent?: number; barColor?: string; isCount?: boolean; testId: string;
}) {
  const animatedValue = useAnimatedCounter(value);

  const bgColors: Record<string, string> = {
    green: "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800",
    red: "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800",
    emerald: "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800",
    orange: "bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800",
    blue: "bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800",
    purple: "bg-purple-50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800",
  };
  const txtColors: Record<string, string> = {
    green: "text-green-700 dark:text-green-400",
    red: "text-red-700 dark:text-red-400",
    emerald: "text-emerald-700 dark:text-emerald-400",
    orange: "text-orange-700 dark:text-orange-400",
    blue: "text-blue-700 dark:text-blue-400",
    purple: "text-purple-700 dark:text-purple-400",
  };

  return (
    <div className={`p-3 rounded-lg border ${bgColors[color] || ""}`}>
      <div className="flex items-center gap-1.5 mb-1">
        {icon}
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
      <p className={`text-lg font-bold ${txtColors[color] || ""}`} data-testid={testId}>
        {isCount ? animatedValue : formatMontant(animatedValue)}
      </p>
      {barPercent !== undefined && barColor && (
        <div className="mt-2 h-1.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
          <div className={`h-full rounded-full progress-bar-animate ${barColor}`} style={{ width: `${Math.min(barPercent, 100)}%` }} />
        </div>
      )}
    </div>
  );
}
