import { useAuth } from "@/lib/auth";
import { useTheme } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";
import { Store, LogOut, Settings, User, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { SettingsModal } from "./settings-modal";

export function AppHeader() {
  const { user, logout, isAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [showSettings, setShowSettings] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-50 bg-amber-500 dark:bg-amber-700 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Store className="w-5 h-5 flex-shrink-0" />
            <h1 className="font-bold text-lg truncate hidden sm:block">Registre de Caisse</h1>
            <h1 className="font-bold text-lg sm:hidden">Caisse</h1>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 bg-white/15 rounded-md px-2.5 py-1 text-sm">
              <User className="w-3.5 h-3.5" />
              <span className="font-medium">{user?.username}</span>
              <span className="text-white/70">({user?.role === "administrateur" ? "Admin" : "Employé"})</span>
            </div>

            <Button
              size="icon"
              variant="ghost"
              className="text-white"
              onClick={toggleTheme}
              data-testid="button-toggle-theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>

            <Button
              size="icon"
              variant="ghost"
              className="text-white"
              onClick={() => setShowSettings(true)}
              data-testid="button-settings"
            >
              <Settings className="w-4 h-4" />
            </Button>

            <Button
              size="sm"
              variant="ghost"
              className="text-white"
              onClick={logout}
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline ml-1">Déconnexion</span>
            </Button>
          </div>
        </div>
      </header>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </>
  );
}
