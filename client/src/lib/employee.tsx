import { createContext, useContext, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";

interface EmployeeContext {
  employees: { id: number; username: string }[];
  /** Employé affiché dans Présences, Dépenses et Stats. Pour un employé connecté : lui-même. */
  employe: string;
  setEmploye: (username: string) => void;
}

const Ctx = createContext<EmployeeContext | null>(null);
const STORAGE_KEY = "caisse.employe";

export function EmployeeProvider({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const { data: employees = [] } = useQuery<{ id: number; username: string }[]>({ queryKey: ["/api/employees"], enabled: !!user });
  const [selected, setSelected] = useState<string>(() => {
    try { return localStorage.getItem(STORAGE_KEY) || ""; } catch { return ""; }
  });

  // Choix mémorisé seulement s'il existe encore ; sinon le premier employé
  const employe = !isAdmin
    ? user?.username || ""
    : employees.some(e => e.username === selected) ? selected : employees[0]?.username || "";

  useEffect(() => {
    try { if (isAdmin && employe) localStorage.setItem(STORAGE_KEY, employe); } catch {}
  }, [isAdmin, employe]);

  return <Ctx.Provider value={{ employees, employe, setEmploye: setSelected }}>{children}</Ctx.Provider>;
}

export function useEmployee() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useEmployee must be used within EmployeeProvider");
  return ctx;
}
