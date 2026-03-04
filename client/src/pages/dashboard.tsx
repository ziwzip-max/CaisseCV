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

const allTabs = [
  { id: "caisse", label: "Caisse", icon: Wallet, adminOnly: false },
  { id: "colis", label: "Suivi des Colis", icon: Package, adminOnly: false },
  { id: "stats", label: "Stats Mensuelles", icon: BarChart3, adminOnly: false },
  { id: "annual", label: "Bilan Annuel", icon: CalendarDays, adminOnly: true },
  { id: "depenses", label: "Dépenses", icon: Receipt, adminOnly: true },
  { id: "attendance", label: "Présences", icon: UserCheck, adminOnly: true },
];

export default function Dashboard() {
  const { isAdmin } = useAuth();
  const [showSettings, setShowSettings] = useState(false);
  const tabs = useMemo(() => allTabs.filter(t => !t.adminOnly || isAdmin), [isAdmin]);
  const [activeTab, setActiveTab] = useState("caisse");
  const [mobileOpen, setMobileOpen] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  const { data: transactions = [] } = useQuery<Transaction[]>({ queryKey: ["/api/transactions"] });
  const { data: allColis = [] } = useQuery<Colis[]>({ queryKey: ["/api/colis"] });

  const today = new Date().toISOString().slice(0, 10);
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

      <div className="sticky top-14 z-40 bg-background border-b">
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
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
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

          <div className="sm:hidden flex items-center px-4 py-2">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2">
                  <Menu className="w-4 h-4" />
                  {tabs.find(t => t.id === activeTab)?.label}
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <div className="py-4">
                  <div className="px-4 pb-3 mb-2 border-b">
                    <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Navigation</h2>
                  </div>
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    const count = badgeCounts[tab.id];
                    return (
                      <button
                        key={tab.id}
                        onClick={() => handleTabChange(tab.id)}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors ${
                          isActive
                            ? "bg-primary/10 text-primary border-l-2 border-primary"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {tab.label}
                        {count !== undefined && count > 0 && (
                          <span className={`ml-auto text-[10px] font-bold rounded-full px-1.5 py-0.5 leading-none ${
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
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div key={activeTab} className="animate-fade-in">
          {activeTab === "caisse" && <TabCaisse />}
          {activeTab === "colis" && <TabColis />}
          {activeTab === "stats" && <TabStats />}
          {activeTab === "annual" && isAdmin && <TabAnnual />}
          {activeTab === "depenses" && isAdmin && <TabDepenses />}
          {activeTab === "attendance" && isAdmin && <TabAttendance />}
        </div>
      </main>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  );
}
