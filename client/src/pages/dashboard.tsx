import { useState, useMemo } from "react";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/lib/auth";
import { TabCaisse } from "@/components/tab-caisse";
import { TabColis } from "@/components/tab-colis";
import { TabStats } from "@/components/tab-stats";
import { TabDepenses } from "@/components/tab-depenses";
import { TabAnnual } from "@/components/tab-annual";
import { TabAttendance } from "@/components/tab-attendance";
import { Wallet, Package, BarChart3, Receipt, CalendarDays, UserCheck } from "lucide-react";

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
  const tabs = useMemo(() => allTabs.filter(t => !t.adminOnly || isAdmin), [isAdmin]);
  const [activeTab, setActiveTab] = useState("caisse");

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <div className="sticky top-14 z-40 bg-background border-b">
        <div className="max-w-7xl mx-auto">
          <div className="flex overflow-x-auto scrollbar-hide">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-all duration-200 min-h-[44px] ${
                    isActive
                      ? "border-amber-500 text-amber-600 dark:text-amber-400"
                      : "border-transparent text-muted-foreground"
                  }`}
                  data-testid={`tab-${tab.id}`}
                >
                  <Icon className={`w-4 h-4 transition-transform duration-200 ${isActive ? "scale-110" : ""}`} />
                  {tab.label}
                </button>
              );
            })}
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
    </div>
  );
}
