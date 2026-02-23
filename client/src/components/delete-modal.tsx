import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Trash2 } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  loading?: boolean;
  message?: string;
}

export function DeleteModal({ open, onClose, onConfirm, loading, message }: Props) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="w-5 h-5" />
            Confirmer la suppression
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {message || "Etes-vous sur de vouloir supprimer cet element ? Cette action est irreversible."}
        </p>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="secondary" onClick={onClose} disabled={loading} data-testid="button-cancel-delete">
            Annuler
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={loading} data-testid="button-confirm-delete">
            <Trash2 className="w-4 h-4 mr-1" />
            {loading ? "Suppression..." : "Supprimer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
