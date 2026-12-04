import { useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";

interface UndoDeleteOptions {
  endpoint: string;
  invalidateKeys: string[];
  entityName: string;
}

const UNDO_DELAY_MS = 6000;

// La ligne disparaît tout de suite, mais le DELETE n'est envoyé qu'après le délai d'annulation.
// Recréer l'élément après coup lui donnerait un nouvel id (et perdrait l'état d'encaissement d'un colis).
export function useUndoDelete({ endpoint, invalidateKeys, entityName }: UndoDeleteOptions) {
  const { toast } = useToast();

  const deleteWithUndo = useCallback((id: number, _itemData?: Record<string, any>) => {
    const refresh = () => invalidateKeys.forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
    queryClient.setQueryData<{ id: number }[]>([invalidateKeys[0]], (rows) => rows?.filter(r => r.id !== id));

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      try {
        await apiRequest("DELETE", `${endpoint}/${id}`);
      } catch (error) {
        toast({ title: "Erreur lors de la suppression", description: (error as Error)?.message || "Veuillez réessayer.", variant: "destructive" });
      }
      refresh();
    }, UNDO_DELAY_MS);

    const { dismiss } = toast({
      title: `${entityName} supprimé(e)`,
      description: (
        <button
          onClick={() => {
            cancelled = true;
            clearTimeout(timer);
            dismiss();
            refresh();
            toast({ title: `${entityName} restauré(e)` });
          }}
          className="mt-1 inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          data-testid={`button-undo-delete-${id}`}
        >
          Annuler la suppression
        </button>
      ),
      duration: UNDO_DELAY_MS,
    });
  }, [endpoint, invalidateKeys, entityName, toast]);

  return { deleteWithUndo };
}
