import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { apiRequest } from "@/lib/queryClient";
import { Lock, Database, Download } from "lucide-react";

interface Props {
  onClose: () => void;
}

export function SettingsModal({ onClose }: Props) {
  const { toast } = useToast();
  const { isAdmin } = useAuth();
  const [adminPw, setAdminPw] = useState("");
  const [employePw, setEmployePw] = useState("");
  const [loading, setLoading] = useState(false);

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

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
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
                  Téléchargez une copie de toutes vos données au format JSON.
                </p>
                <Button variant="outline" onClick={handleBackup} className="w-full" data-testid="button-backup">
                  <Download className="w-4 h-4 mr-2" />
                  Télécharger la sauvegarde (JSON)
                </Button>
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
