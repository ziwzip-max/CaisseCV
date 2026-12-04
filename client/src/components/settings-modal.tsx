import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useEmployee } from "@/lib/employee";
import { Lock, UserPlus, Database, Download, Upload, AlertTriangle, ChevronDown, ChevronUp, ScrollText, Monitor, Smartphone } from "lucide-react";

interface Props {
  onClose: () => void;
}

interface AuditEntry {
  id: number;
  action: string;
  performedBy: string;
  details: string;
  createdAt: string;
  userAgent?: string | null;
}

function getDeviceIcon(userAgent: string | null | undefined) {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  const isMobile = /mobile|android|iphone|ipad/.test(ua);
  if (isMobile) return <Smartphone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />;
  return <Monitor className="w-3.5 h-3.5 text-muted-foreground shrink-0" />;
}

const ACTION_LABELS: Record<string, string> = {
  delete_transaction: "Suppression transaction",
  delete_colis: "Suppression colis",
  delete_facture: "Suppression facture",
  delete_salaire: "Suppression salaire",
  caisse_reset: "Clôture de caisse",
  restore_backup: "Restauration sauvegarde",
  password_change: "Modification mot de passe",
  create_employee: "Création compte employé",
  encaissement_colis: "Encaissement colis",
};

function relativeTime(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return "il y a quelques secondes";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  return `il y a ${Math.floor(diff / 86400)} j`;
}

function getWeekRange() {
  const now = new Date();
  const day = now.getDay();
  const diffToMon = (day === 0 ? -6 : 1 - day);
  const mon = new Date(now);
  mon.setDate(now.getDate() + diffToMon);
  mon.setHours(0, 0, 0, 0);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  sun.setHours(23, 59, 59, 999);
  return { start: mon, end: sun };
}

export function SettingsModal({ onClose }: Props) {
  const { toast } = useToast();
  const { isAdmin } = useAuth();
  const { employees } = useEmployee();
  const [pwUser, setPwUser] = useState("admin");
  const [newPw, setNewPw] = useState("");
  const [empName, setEmpName] = useState("");
  const [empPw, setEmpPw] = useState("");
  const [addingEmp, setAddingEmp] = useState(false);
  const { data: autoBackups } = useQuery<{ dir: string; files: { name: string; size: number }[] }>({
    queryKey: ["/api/auto-backups"],
    enabled: isAdmin,
  });
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditFilter, setAuditFilter] = useState<"all" | "week" | "month">("all");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: auditLog = [] } = useQuery<AuditEntry[]>({
    queryKey: ["/api/audit-log"],
    enabled: isAdmin && auditOpen,
  });

  const filteredAuditLog = auditLog.filter(entry => {
    if (auditFilter === "all") return true;
    const entryDate = new Date(entry.createdAt);
    if (auditFilter === "week") {
      const { start, end } = getWeekRange();
      return entryDate >= start && entryDate <= end;
    }
    if (auditFilter === "month") {
      const now = new Date();
      return entryDate.getFullYear() === now.getFullYear() && entryDate.getMonth() === now.getMonth();
    }
    return true;
  });

  const handleSave = async () => {
    setLoading(true);
    try {
      await apiRequest("PUT", "/api/auth/password", { username: pwUser, password: newPw });
      toast({ title: `Mot de passe de ${pwUser} changé` });
      setNewPw("");
    } catch (error) {
      toast({ title: "Erreur lors de la mise à jour", description: (error as Error).message.replace(/^\d+: /, ""), variant: "destructive" });
    }
    setLoading(false);
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingEmp(true);
    try {
      const res = await apiRequest("POST", "/api/employees", { username: empName.trim(), password: empPw });
      const created = await res.json();
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: `Compte ${created.username} créé` });
      setEmpName(""); setEmpPw("");
    } catch (error) {
      toast({ title: "Création impossible", description: (error as Error).message.replace(/^\d+: /, ""), variant: "destructive" });
    }
    setAddingEmp(false);
  };

  const handleBackup = async () => {
    try {
      const res = await fetch("/api/backup", { credentials: "include" });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup_registre_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "Sauvegarde téléchargée avec succès" });
    } catch {
      toast({ title: "Erreur lors de la sauvegarde", variant: "destructive" });
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm(`Remplacer les données actuelles par celles de « ${file.name} » ?`)) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setRestoring(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      await apiRequest("POST", "/api/restore", data);
      queryClient.invalidateQueries();
      toast({ title: "Restauration effectuée avec succès" });
    } catch (error) {
      toast({ title: "Erreur lors de la restauration", description: (error as Error)?.message, variant: "destructive" });
    }
    setRestoring(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Paramètres
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-6">
          {isAdmin ? (
            <div className="space-y-4">
              <h3 className="text-sm font-medium border-b pb-2">Mots de passe</h3>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-end">
                <div className="space-y-1">
                  <Label htmlFor="pw-account">Compte</Label>
                  <select id="pw-account" value={pwUser} onChange={(e) => setPwUser(e.target.value)} className="w-full h-10 rounded-md border bg-background px-3 text-base capitalize">
                    <option value="admin">admin (administrateur)</option>
                    {employees.map(e => <option key={e.id} value={e.username}>{e.username}</option>)}
                  </select>
                </div>
                <span />
                <div className="space-y-1">
                  <Label htmlFor="pw-new">Nouveau mot de passe</Label>
                  <Input id="pw-new" type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} aria-describedby="pw-help" data-testid="input-new-password" />
                </div>
                <Button className="h-10" onClick={handleSave} disabled={loading || newPw.length < 6} data-testid="button-save-passwords">
                  {loading ? "…" : "Changer"}
                </Button>
              </div>
              <p id="pw-help" className="text-xs text-muted-foreground">6 caractères minimum.</p>

              <h3 className="text-sm font-medium border-b pb-2 flex items-center gap-2"><UserPlus className="w-4 h-4" aria-hidden="true" />Ajouter un employé</h3>
              <form onSubmit={handleAddEmployee} className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="emp-name">Identifiant</Label>
                  <Input id="emp-name" value={empName} onChange={(e) => setEmpName(e.target.value)} autoComplete="off" placeholder="ex : sami" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="emp-pw">Mot de passe</Label>
                  <Input id="emp-pw" type="password" autoComplete="new-password" value={empPw} onChange={(e) => setEmpPw(e.target.value)} />
                </div>
                <Button type="submit" variant="outline" className="col-span-2 h-10" disabled={!empName.trim() || empPw.length < 6 || addingEmp}>
                  {addingEmp ? "Création…" : "Créer le compte employé"}
                </Button>
              </form>
              <div className="space-y-4">
                <h3 className="text-sm font-medium border-b pb-2 flex items-center gap-2">
                  <Database className="w-4 h-4" />
                  Sauvegarde & Restauration
                </h3>
                <p className="text-xs text-muted-foreground">
                  Téléchargez une copie de toutes vos données ou restaurez depuis un fichier de sauvegarde.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={handleBackup} data-testid="button-backup">
                    <Download className="w-4 h-4 mr-2" />
                    Sauvegarder
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={restoring}
                    data-testid="button-restore"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {restoring ? "Restauration..." : "Restaurer"}
                  </Button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleRestore}
                />
                {autoBackups && (
                  <details className="text-sm">
                    <summary className="cursor-pointer py-1 font-medium">Sauvegardes automatiques ({autoBackups.files.length})</summary>
                    <p className="text-xs text-muted-foreground my-1">Une par jour, les 30 dernières sont gardées sur le serveur.</p>
                    {autoBackups.files.length === 0 ? <p className="text-xs text-muted-foreground">Aucune pour l'instant.</p> : (
                      <ul className="divide-y">
                        {autoBackups.files.map(f => (
                          <li key={f.name} className="flex justify-between items-center gap-2 py-1">
                            <span className="truncate">{f.name.slice(16, 26).split("-").reverse().join("/")}</span>
                            <a className="text-primary underline min-h-10 inline-flex items-center" href={`/api/auto-backups/${f.name}`} download>Télécharger ({Math.ceil(f.size / 1024)} Ko)</a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </details>
                )}
                <div className="flex items-start gap-2 p-2 rounded-md bg-muted border">
                  <AlertTriangle className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
                  <p className="text-xs text-muted-foreground">
                    La restauration remplace les données actuelles par celles du fichier. Téléchargez d'abord une sauvegarde.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  className="w-full flex items-center justify-between text-sm font-medium border-b pb-2 hover:text-primary transition-colors"
                  onClick={() => setAuditOpen((v) => !v)}
                >
                  <span className="flex items-center gap-2">
                    <ScrollText className="w-4 h-4" />
                    Journal d'activité
                  </span>
                  {auditOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {auditOpen && (
                  <div className="space-y-2">
                    <div className="flex gap-1">
                      {(["all", "week", "month"] as const).map((f) => (
                        <Button
                          key={f}
                          size="sm"
                          variant={auditFilter === f ? "default" : "outline"}
                          className="h-7 text-xs px-2.5"
                          onClick={() => setAuditFilter(f)}
                        >
                          {f === "all" ? "Tout" : f === "week" ? "Cette semaine" : "Ce mois"}
                        </Button>
                      ))}
                    </div>
                    <div className="space-y-1 max-h-52 overflow-y-auto rounded-md border bg-muted/30 p-2">
                      {filteredAuditLog.length === 0 ? (
                        <p className="text-xs text-muted-foreground text-center py-4">Aucune activité enregistrée.</p>
                      ) : (
                        filteredAuditLog.map((entry) => (
                          <div key={entry.id} className="flex items-start justify-between gap-2 py-1.5 border-b last:border-0">
                            <div className="min-w-0">
                              <p className="text-xs font-medium truncate">
                                {ACTION_LABELS[entry.action] ?? entry.action}
                              </p>
                              <p className="text-xs text-muted-foreground flex items-center gap-1">
                                {getDeviceIcon(entry.userAgent)}
                                <span>par {entry.performedBy}</span>
                              </p>
                            </div>
                            <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                              {relativeTime(entry.createdAt)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              Seul l'administrateur peut modifier les paramètres.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
