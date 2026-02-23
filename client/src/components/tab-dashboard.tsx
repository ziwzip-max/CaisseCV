import { useQuery } from "@tanstack/react-query";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";
import { formatMontant, todayStr, getMonthName, getCurrentMonthYear } from "@/lib/helpers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, Package, TrendingUp, TrendingDown, CalendarDays, BarChart3, Activity } from "lucide-react";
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

export function TabDashboard() {
  const { month: curMonth, year: curYear } = getCurrentMonthYear();
  const today = todayStr();

  // Fetch data
  const { data: transactions = [], isLoading: txLoading } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: allColis = [], isLoading: colisLoading } = useQuery<Colis[]>({
    queryKey: ["/api/colis"],
  });

  const { data: stats } = useQuery<MonthlyStats>({
    queryKey: ["/api/stats", curMonth, curYear],
  });

  // Calculate today's revenue
  const todayTransactions = transactions.filter(tx => tx.date === today);
  const todayServices = todayTransactions
    .filter(tx => tx.type === "Services")
    .reduce((sum, tx) => sum + tx.montant, 0);
  const todayVentes = todayTransactions
    .filter(tx => tx.type === "Ventes")
    .reduce((sum, tx) => sum + tx.montant, 0);
  const todayRevenue = todayServices + todayVentes;

  // Count pending parcels
  const pendingColis = allColis.filter(c => c.etat === "En cours").length;

  // Get current month stats
  const s = stats || {
    totalServices: 0,
    totalVentes: 0,
    revenusColis: 0,
    totalRevenus: 0,
    totalFactures: 0,
    totalSalaires: 0,
    totalDepenses: 0,
    soldeNet: 0,
  };

  // Count items for current month
  const monthTransactions = transactions.filter(tx => {
    const parts = tx.date.split("-");
    return parseInt(parts[0]) === curYear && parseInt(parts[1]) === curMonth + 1;
  });
  const monthColis = allColis.filter(c => {
    const parts = c.date.split("-");
    return parseInt(parts[0]) === curYear && parseInt(parts[1]) === curMonth + 1;
  });

  const isLoading = txLoading || colisLoading;

  // Animated counters
  const animatedRevenue = useAnimatedCounter(todayRevenue, 800);
  const animatedBalance = useAnimatedCounter(s.soldeNet, 800);
  const animatedPending = useAnimatedCounter(pendingColis);

  return (
    <div className="space-y-6 animate-fade-in" data-testid="tab-dashboard">
      {/* Header */}
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Activity className="w-5 h-5 text-amber-500" />
          Résumé du Jour
        </h2>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" data-testid="spinner-loading" />
        </div>
      )}

      {!isLoading && (
        <>
          {/* Main stat cards grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Today's Revenue Card - Green */}
            <Card className="border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/20">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground font-medium mb-2">Revenus du Jour</p>
                    <div className="flex items-baseline gap-2">
                      <p className="text-3xl font-bold text-green-700 dark:text-green-400" data-testid="text-today-revenue">
                        {formatMontant(animatedRevenue)}
                      </p>
                    </div>
                    <div className="mt-3 text-xs space-y-1 text-muted-foreground">
                      <p>Services: <span className="text-green-700 dark:text-green-400 font-semibold">{todayServices} DT</span></p>
                      <p>Ventes: <span className="text-green-700 dark:text-green-400 font-semibold">{todayVentes} DT</span></p>
                    </div>
                  </div>
                  <div className="w-12 h-12 rounded-lg bg-green-200 dark:bg-green-900/40 flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="w-6 h-6 text-green-700 dark:text-green-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Pending Parcels Card - Blue */}
            <Card className="border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/20">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground font-medium mb-2">Colis En Cours</p>
                    <p className="text-3xl font-bold text-blue-700 dark:text-blue-400" data-testid="text-pending-colis">
                      {animatedPending}
                    </p>
                    <p className="text-xs text-muted-foreground mt-3">En attente de traitement</p>
                  </div>
                  <div className="w-12 h-12 rounded-lg bg-blue-200 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0">
                    <Package className="w-6 h-6 text-blue-700 dark:text-blue-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Monthly Balance Card - Amber/Red */}
            <Card
              className={`border-2 ${
                s.soldeNet >= 0
                  ? "border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/20"
                  : "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/20"
              }`}
            >
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground font-medium mb-2">Bilan du Mois</p>
                    <p
                      className={`text-3xl font-bold ${
                        s.soldeNet >= 0
                          ? "text-amber-700 dark:text-amber-400"
                          : "text-red-700 dark:text-red-400"
                      }`}
                      data-testid="text-monthly-balance"
                    >
                      {formatMontant(animatedBalance)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-3">{getMonthName(curMonth)} {curYear}</p>
                  </div>
                  <div
                    className={`w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      s.soldeNet >= 0
                        ? "bg-amber-200 dark:bg-amber-900/40"
                        : "bg-red-200 dark:bg-red-900/40"
                    }`}
                  >
                    {s.soldeNet >= 0 ? (
                      <Wallet className={`w-6 h-6 text-amber-700 dark:text-amber-400`} />
                    ) : (
                      <TrendingDown className={`w-6 h-6 text-red-700 dark:text-red-400`} />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Secondary stats grid */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Statistiques du Mois
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <StatBox
                  icon={<TrendingUp className="w-4 h-4 text-blue-500" />}
                  label="Services"
                  value={s.totalServices}
                  testId="stat-services"
                />
                <StatBox
                  icon={<TrendingUp className="w-4 h-4 text-green-500" />}
                  label="Ventes"
                  value={s.totalVentes}
                  testId="stat-ventes"
                />
                <StatBox
                  icon={<Package className="w-4 h-4 text-purple-500" />}
                  label="Colis"
                  value={monthColis.length}
                  isCount
                  testId="stat-colis-count"
                />
                <StatBox
                  icon={<CalendarDays className="w-4 h-4 text-orange-500" />}
                  label="Transactions"
                  value={monthTransactions.length}
                  isCount
                  testId="stat-tx-count"
                />
                <StatBox
                  icon={<BarChart3 className="w-4 h-4 text-indigo-500" />}
                  label="Factures"
                  value={s.totalFactures}
                  isCount
                  testId="stat-factures-count"
                />
                <StatBox
                  icon={<Wallet className="w-4 h-4 text-amber-500" />}
                  label="Revenus Colis"
                  value={s.revenusColis}
                  testId="stat-revenus-colis"
                />
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function StatBox({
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
