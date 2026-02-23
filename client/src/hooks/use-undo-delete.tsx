import { useRef, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";

interface UndoDeleteOptions {
  endpoint: string;
  invalidateKeys: string[];
  entityName: string;
}

export function useUndoDelete({ endpoint, invalidateKeys, entityName }: UndoDeleteOptions) {
  const { toast } = useToast();
  const pendingMap = useRef<Map<number, Record<string, any>>>(new Map());

  const deleteWithUndo = useCallback(async (id: number, itemData: Record<string, any>) => {
    try {
      await apiRequest("DELETE", `${endpoint}/${id}`);
      invalidateKeys.forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));

      const { id: _removeId, ...restoreData } = itemData;
      pendingMap.current.set(id, restoreData);

      const { dismiss } = toast({
        title: `${entityName} supprimé(e)`,
        description: (
          <button
            onClick={async () => {
              dismiss();
              const data = pendingMap.current.get(id);
              if (!data) return;
              pendingMap.current.delete(id);
              try {
                await apiRequest("POST", endpoint, data);
                invalidateKeys.forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
                toast({ title: `${entityName} restauré(e)` });
              } catch {
                toast({ title: "Erreur lors de la restauration", variant: "destructive" });
              }
            }}
            className="mt-1 inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md bg-amber-500 text-white hover:bg-amber-600 transition-colors"
            data-testid={`button-undo-delete-${id}`}
          >
            Annuler la suppression
          </button>
        ),
        duration: 6000,
      });

      setTimeout(() => {
        pendingMap.current.delete(id);
      }, 6500);

    } catch {
      toast({ title: "Erreur lors de la suppression", variant: "destructive" });
    }
  }, [endpoint, invalidateKeys, entityName, toast]);

  return { deleteWithUndo };
}
