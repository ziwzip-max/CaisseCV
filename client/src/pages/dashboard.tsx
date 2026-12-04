import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/lib/auth";
import { TabCaisse } from "@/components/tab-caisse";
import { TabColis } from "@/components/tab-colis";
import { TabStats } from "@/components/tab-stats";
import { TabDepenses } from "@/components/tab-depenses";
import { TabAnnual } from "@/components/tab-annual";
import { TabAttendance } from "@/components/tab-attendance";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Wallet, Package, BarChart3, Receipt, CalendarDays, UserCheck, Menu, Settings } from "lucide-react";
import type { Transaction, Colis } from "@shared/schema";
import { SettingsModal } from "@/components/settings-modal";
import { todayStr } from "@/lib/helpers";
import { useEmployee } from "@/lib/employee";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// L'admin choisit l'employé affiché dans Présences, Dépenses et Stats
function EmployeePicker() {
  const { employees, employe, setEmploye } = useEmployee();
  if (employees.length === 0) return <p className="text-sm text-muted-foreground mb-4">Aucun employé : ajoutez-en un dans Paramètres.</p>;
  return (
    <div className="flex items-center gap-2 mb-4">
      <label htmlFor="employe-picker" className="text-sm text-muted-foreground">Employé</label>
      <Select value={employe} onValueChange={setEmploye}>
        <SelectTrigger id="employe-picker" className="w-48 h-10 capitalize" data-testid="select-employe"><SelectValue /></SelectTrigger>
        <SelectContent>
          {employees.map(e => <SelectItem key={e.id} value={e.username} className="capitalize">{e.username}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

const allTabs = [
  { id: "caisse", label: "Caisse", short: "Caisse", icon: Wallet, adminOnly: false },
  { id: "colis", label: "Suivi des Colis", short: "Colis", icon: Package, adminOnly: false },
  { id: "stats", label: "Stats Mensuelles", short: "Stats", icon: BarChart3, adminOnly: false },
  { id: "annual", label: "Bilan Annuel", icon: CalendarDays, adminOnly: true },
  { id: "depenses", label: "Dépenses", icon: Receipt, adminOnly: true },
  { id: "attendance", label: "Présences", icon: UserCheck, adminOnly: true },
];

export default function Dashboard() {
  const { isAdmin } = useAuth();
  const [showSettings, setShowSettings] = useState(false);
  const tabs = useMemo(() => allTabs.filter(t => !t.adminOnly || isAdmin), [isAdmin]);
  const primaryTabs = tabs.slice(0, 3);
  const moreTabs = tabs.slice(3);
  const [activeTab, setActiveTab] = useState("caisse");
  const [mobileOpen, setMobileOpen] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  const { data: transactions = [] } = useQuery<Transaction[]>({ queryKey: ["/api/transactions"] });
  const { data: allColis = [] } = useQuery<Colis[]>({ queryKey: ["/api/colis"] });

  const today = todayStr();
  const todayTxCount = transactions.filter(t => t.date === today).length;
  const pendingColisCount = allColis.filter(c => c.etat === "En cours").length;

  const badgeCounts: Record<string, number> = useMemo(() => ({
    caisse: todayTxCount,
    colis: pendingColisCount,
  }), [todayTxCount, pendingColisCount]);

  useEffect(() => {
    const el = tabRefs.current[activeTab];
    if (el) {
      setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
    }
  }, [activeTab, tabs]);

  const handleTabChange = (id: string) => {
    setActiveTab(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <div className="hidden sm:block sticky top-14 z-40 bg-background border-b">
        <div className="max-w-7xl mx-auto">
          <div className="hidden sm:block relative">
            <div className="flex items-center overflow-x-auto scrollbar-hide">
              <div className="flex flex-1 justify-center">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  const count = badgeCounts[tab.id];
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => { tabRefs.current[tab.id] = el; }}
                      onClick={() => handleTabChange(tab.id)}
                      className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 border-transparent transition-colors duration-200 min-h-[44px] ${
                        isActive
                          ? "text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                      data-testid={`tab-${tab.id}`}
                    >
                      <Icon className={`w-4 h-4 transition-transform duration-200 ${isActive ? "scale-110" : ""}`} />
                      {tab.label}
                      {count !== undefined && count > 0 && (
                        <span className={`ml-1 text-[10px] font-bold rounded-full px-1.5 py-0.5 leading-none ${
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex-shrink-0 px-2">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-10 w-10 text-muted-foreground hover:text-foreground"
                  aria-label="Paramètres"
                  onClick={() => setShowSettings(true)}
                  data-testid="button-settings"
                >
                  <Settings className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <div
              className="absolute bottom-0 h-0.5 bg-primary transition-all duration-300 ease-out"
              style={{ left: indicator.left, width: indicator.width }}
            />
          </div>

        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 py-6 pb-28 sm:pb-6">
        {isAdmin && ["attendance", "depenses", "stats"].includes(activeTab) && <EmployeePicker />}
        <div key={activeTab} className="animate-fade-in">
          {activeTab === "caisse" && <TabCaisse />}
          {activeTab === "colis" && <TabColis />}
          {activeTab === "stats" && <TabStats />}
          {activeTab === "annual" && isAdmin && <TabAnnual />}
          {activeTab === "depenses" && isAdmin && <TabDepenses />}
          {activeTab === "attendance" && isAdmin && <TabAttendance />}
        </div>
      </main>

      {/* Mobile : barre d'onglets en bas, accessible au pouce ; le reste dans « Plus » */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-50 bg-background border-t grid grid-cols-4" style={{ paddingBottom: "env(safe-area-inset-bottom)" }} aria-label="Navigation principale">
        {primaryTabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const count = badgeCounts[tab.id];
          return (
            <button key={tab.id} onClick={() => handleTabChange(tab.id)} aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-14 text-xs ${isActive ? "text-primary font-bold" : "text-muted-foreground"}`}>
              <Icon className="w-5 h-5" aria-hidden="true" />
              {tab.short}
              {count !== undefined && count > 0 && (
                <span className="absolute top-1.5 left-1/2 ml-2 text-[10px] font-bold rounded-full px-1.5 leading-4 bg-primary text-primary-foreground tabular-nums" aria-label={`${count} en attente`}>{count}</span>
              )}
            </button>
          );
        })}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <button className={`flex flex-col items-center justify-center gap-0.5 min-h-14 text-xs ${moreTabs.some(t => t.id === activeTab) ? "text-primary font-bold" : "text-muted-foreground"}`} aria-label="Plus de rubriques">
              <Menu className="w-5 h-5" aria-hidden="true" />
              Plus
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="p-0 pb-[env(safe-area-inset-bottom)]">
            <div className="py-2">
              {moreTabs.map(tab => {
                const Icon = tab.icon;
                return (
                  <button key={tab.id} onClick={() => handleTabChange(tab.id)}
                    className={`w-full flex items-center gap-3 px-5 min-h-12 text-base ${activeTab === tab.id ? "text-primary font-semibold" : ""}`}>
                    <Icon className="w-5 h-5" aria-hidden="true" />{tab.label}
                  </button>
                );
              })}
              <button onClick={() => { setMobileOpen(false); setShowSettings(true); }} className="w-full flex items-center gap-3 px-5 min-h-12 text-base" data-testid="button-settings-mobile">
                <Settings className="w-5 h-5" aria-hidden="true" />Paramètres
              </button>
            </div>
          </SheetContent>
        </Sheet>
      </nav>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  );
}
