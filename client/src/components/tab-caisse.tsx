import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { todayStr, formatDateFR, formatMontant } from "@/lib/helpers";
import { exportTableToCSV, printTable } from "@/lib/export";
import { Plus, Trash2, Wallet, RotateCcw, TrendingUp, TrendingDown, Calculator, BarChart3, CalendarDays, AlertTriangle, CalendarIcon, Wrench, ShoppingBag, FileText, FileSpreadsheet, StickyNote } from "lucide-react";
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

export function TabCaisse() {
  const { isAdmin, user } = useAuth();
  const { toast } = useToast();
  const [date, setDate] = useState(todayStr());
  const [montantServices, setMontantServices] = useState("");
  const [montantVentes, setMontantVentes] = useState("");
  const [showResetModal, setShowResetModal] = useState(false);
  const [balancePulse, setBalancePulse] = useState(false);
  const [stickyContent, setStickyContent] = useState("");
  const stickyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevBalanceRef = useRef<number | null>(null);

  const { data: transactions = [], isLoading: txLoading } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: balance = 0 } = useQuery<number>({
    queryKey: ["/api/caisse/balance"],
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

  const nbTransactions = transactions.length;
  const uniqueDays = new Set(transactions.map(t => t.date)).size;
  const moyenneJour = uniqueDays > 0 ? Math.round((s.totalServices + s.totalVentes) / uniqueDays) : 0;

  const maxRevDep = Math.max(s.totalRevenus, s.totalDepenses, 1);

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

  const exportPDF = () => {
    const headers = ["Date", "Type", "Montant (DT)"];
    const rows = transactions.map(tx => [formatDateFR(tx.date), tx.type, `${tx.montant}`]);
    const summary = [["", "Solde de la Caisse", `${balance} DT`]];
    printTable("Registre de Caisse — Transactions", headers, rows, summary, user?.username || "");
  };

  const exportExcel = () => {
    const headers = ["Date", "Type", "Montant (DT)"];
    const rows = transactions.map(tx => [formatDateFR(tx.date), tx.type, `${tx.montant}`]);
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
          </CardHeader>
          <CardContent>
            {txLoading ? (
              <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" /></div>
            ) : transactions.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Aucune transaction</p>
            ) : (
              <div className="overflow-x-auto -mx-6 max-h-[420px] overflow-y-auto">
                <table className="w-full min-w-[400px] text-sm">
                  <thead className="sticky top-0 bg-background z-10">
                    <tr className="border-b bg-muted/50">
                      <th className="text-left px-4 py-2 font-medium">Date</th>
                      <th className="text-left px-4 py-2 font-medium">Type</th>
                      <th className="text-right px-4 py-2 font-medium">Montant (DT)</th>
                      {isAdmin && <th className="text-center px-4 py-2 font-medium">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => (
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

      <Dialog open={showResetModal} onOpenChange={setShowResetModal}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Vider la Caisse
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Êtes-vous sûr de vouloir vider la caisse ?
            Le solde actuel de <strong className="text-foreground">{formatMontant(balance)}</strong> sera remis à 0.
            Les données historiques sont conservées.
          </p>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => setShowResetModal(false)}>Annuler</Button>
            <Button variant="destructive" onClick={() => resetMutation.mutate()} disabled={resetMutation.isPending} data-testid="button-confirm-reset">
              {resetMutation.isPending ? "Remise à zéro..." : "Confirmer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
