import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/hooks/use-theme";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Lock, Database, Download, Upload, AlertTriangle, ChevronDown, ChevronUp, ScrollText, Palette } from "lucide-react";

interface Props {
  onClose: () => void;
}

interface AuditEntry {
  id: number;
  action: string;
  performedBy: string;
  details: string;
  createdAt: string;
}

const ACTION_LABELS: Record<string, string> = {
  delete_transaction: "Suppression transaction",
  delete_colis: "Suppression colis",
  delete_facture: "Suppression facture",
  delete_salaire: "Suppression salaire",
  caisse_reset: "Remise à zéro caisse",
  restore_backup: "Restauration sauvegarde",
  password_change: "Modification mot de passe",
};

function relativeTime(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return "il y a quelques secondes";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  return `il y a ${Math.floor(diff / 86400)} j`;
}

const ACCENTS = [
  { key: "ambre" as const, label: "Ambre", color: "#d97706" },
  { key: "bleu" as const, label: "Bleu Ardoise", color: "hsl(215,55%,42%)" },
  { key: "sauge" as const, label: "Vert Sauge", color: "hsl(152,40%,38%)" },
];

export function SettingsModal({ onClose }: Props) {
  const { toast } = useToast();
  const { isAdmin } = useAuth();
  const { accent, setAccent } = useTheme();
  const [adminPw, setAdminPw] = useState("");
  const [employePw, setEmployePw] = useState("");
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: auditLog = [] } = useQuery<AuditEntry[]>({
    queryKey: ["/api/audit-log"],
    enabled: isAdmin && auditOpen,
  });

  const handleSave = async () => {
    setLoading(true);
    try {
      if (adminPw.trim()) {
        await apiRequest("PUT", "/api/auth/password", { username: "admin", password: adminPw });
      }
      if (employePw.trim()) {
        await apiRequest("PUT", "/api/auth/password", { username: "abdessalem", password: employePw });
      }
      toast({ title: "Mots de passe mis à jour avec succès" });
      onClose();
    } catch {
      toast({ title: "Erreur lors de la mise à jour", variant: "destructive" });
    }
    setLoading(false);
  };

  const handleBackup = async () => {
    try {
      const res = await fetch("/api/backup", { credentials: "include" });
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
    setRestoring(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      await apiRequest("POST", "/api/restore", data);
      queryClient.invalidateQueries();
      toast({ title: "Restauration effectuée avec succès" });
    } catch {
      toast({ title: "Erreur lors de la restauration", variant: "destructive" });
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
          <div className="space-y-3">
            <h3 className="text-sm font-medium border-b pb-2 flex items-center gap-2">
              <Palette className="w-4 h-4" />
              Apparence
            </h3>
            <div className="flex gap-4">
              {ACCENTS.map(({ key, label, color }) => (
                <button
                  key={key}
                  onClick={() => setAccent(key)}
                  className="flex flex-col items-center gap-1.5 group"
                  title={label}
                >
                  <span
                    className={`w-8 h-8 rounded-full transition-all ring-offset-background ring-offset-2 ${
                      accent === key ? "ring-2 ring-foreground scale-110" : "ring-1 ring-border group-hover:scale-105"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                  <span className={`text-xs ${accent === key ? "font-semibold" : "text-muted-foreground"}`}>
                    {label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {isAdmin ? (
            <div className="space-y-4">
              <h3 className="text-sm font-medium border-b pb-2">Mots de passe</h3>
              <div className="space-y-2">
                <Label>Nouveau mot de passe — Admin</Label>
                <Input
                  type="password"
                  placeholder="Laisser vide pour ne pas changer"
                  value={adminPw}
                  onChange={(e) => setAdminPw(e.target.value)}
                  data-testid="input-admin-password"
                />
              </div>
              <div className="space-y-2">
                <Label>Nouveau mot de passe — Abdessalem</Label>
                <Input
                  type="password"
                  placeholder="Laisser vide pour ne pas changer"
                  value={employePw}
                  onChange={(e) => setEmployePw(e.target.value)}
                  data-testid="input-employe-password"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button className="bg-amber-500 text-white" onClick={handleSave} disabled={loading} data-testid="button-save-passwords">
                  {loading ? "Enregistrement..." : "Enregistrer"}
                </Button>
              </div>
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
                <div className="flex items-start gap-2 p-2 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    La restauration ajoute les données sans supprimer les existantes.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  className="w-full flex items-center justify-between text-sm font-medium border-b pb-2 hover:text-amber-600 transition-colors"
                  onClick={() => setAuditOpen((v) => !v)}
                >
                  <span className="flex items-center gap-2">
                    <ScrollText className="w-4 h-4" />
                    Journal d'activité
                  </span>
                  {auditOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {auditOpen && (
                  <div className="space-y-1 max-h-52 overflow-y-auto rounded-md border bg-muted/30 p-2">
                    {auditLog.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">Aucune activité enregistrée.</p>
                    ) : (
                      auditLog.slice(0, 20).map((entry) => (
                        <div key={entry.id} className="flex items-start justify-between gap-2 py-1.5 border-b last:border-0">
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">
                              {ACTION_LABELS[entry.action] ?? entry.action}
                            </p>
                            <p className="text-xs text-muted-foreground">par {entry.performedBy}</p>
                          </div>
                          <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                            {relativeTime(entry.createdAt)}
                          </span>
                        </div>
                      ))
                    )}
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
