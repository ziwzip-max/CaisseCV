import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { todayStr, formatDateFR, formatMontant } from "@/lib/helpers";
import {
  Plus, Wallet, RotateCcw, AlertTriangle, CalendarIcon, Wrench,
  ShoppingBag, StickyNote
} from "lucide-react";
import type { Transaction } from "@shared/schema";

export function TabCaisse() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const [date, setDate] = useState(todayStr());
  const [montantServices, setMontantServices] = useState("");
  const [montantVentes, setMontantVentes] = useState("");
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [balancePulse, setBalancePulse] = useState(false);
  const [stickyContent, setStickyContent] = useState("");
  const stickyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevBalanceRef = useRef<number | null>(null);

  const { data: balance = 0 } = useQuery<number>({
    queryKey: ["/api/caisse/balance"],
  });

  const animatedBalance = useAnimatedCounter(balance, 800);

  useEffect(() => {
    if (prevBalanceRef.current !== null && prevBalanceRef.current !== balance) {
      setBalancePulse(true);
      const timer = setTimeout(() => setBalancePulse(false), 600);
      return () => clearTimeout(timer);
    }
    prevBalanceRef.current = balance;
  }, [balance]);

  const { data: stickyData } = useQuery<{ content: string }>({
    queryKey: ["/api/sticky-note"],
  });

  useEffect(() => {
    if (stickyData?.content !== undefined) {
      setStickyContent(stickyData.content);
    }
  }, [stickyData]);

  const saveStickyMutation = useMutation({
    mutationFn: async (content: string) => {
      await apiRequest("PUT", "/api/sticky-note", { content });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sticky-note"] });
    },
  });

  const handleStickyChange = useCallback((value: string) => {
    setStickyContent(value);
    if (stickyTimerRef.current) clearTimeout(stickyTimerRef.current);
    stickyTimerRef.current = setTimeout(() => {
      saveStickyMutation.mutate(value);
    }, 800);
  }, [saveStickyMutation]);

  const { user } = useAuth();

  const addMutation = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/transactions", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      setMontantServices("");
      setMontantVentes("");
      toast({ title: "Revenu ajouté avec succès" });
    },
    onError: () => toast({ title: "Erreur lors de l'ajout", variant: "destructive" }),
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/caisse/reset");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
      setShowResetModal(false);
      setResetConfirmText("");
      toast({ title: "Caisse vidée avec succès" });
    },
    onError: () => toast({ title: "Erreur", variant: "destructive" }),
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const ms = parseInt(montantServices) || 0;
    const mv = parseInt(montantVentes) || 0;
    if (ms < 1 && mv < 1) return;

    const promises: Promise<any>[] = [];
    if (ms >= 1) {
      promises.push(apiRequest("POST", "/api/transactions", { date, type: "Services", description: "Services", montant: ms, createdBy: user?.username || "" }));
    }
    if (mv >= 1) {
      promises.push(apiRequest("POST", "/api/transactions", { date, type: "Ventes", description: "Ventes", montant: mv, createdBy: user?.username || "" }));
    }
    Promise.all(promises).then(() => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      setMontantServices("");
      setMontantVentes("");
      toast({ title: "Revenus ajoutés avec succès" });
    }).catch(() => toast({ title: "Erreur lors de l'ajout", variant: "destructive" }));
  };

  return (
    <div className="animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Plus className="w-4 h-4" />
                Ajouter les Revenus du Jour
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdd} className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1.5">
                    <CalendarIcon className="w-3.5 h-3.5 text-muted-foreground" />
                    Date
                  </Label>
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-tx-date" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-muted-foreground" />
                    Services (DT)
                  </Label>
                  <Input type="number" min="0" value={montantServices} onChange={(e) => setMontantServices(e.target.value)} placeholder="0" data-testid="input-tx-services" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1.5">
                    <ShoppingBag className="w-3.5 h-3.5 text-muted-foreground" />
                    Ventes (DT)
                  </Label>
                  <Input type="number" min="0" value={montantVentes} onChange={(e) => setMontantVentes(e.target.value)} placeholder="0" data-testid="input-tx-ventes" />
                </div>
                <Button type="submit" className="w-full bg-primary text-primary-foreground" disabled={addMutation.isPending} data-testid="button-add-tx">
                  <Plus className="w-4 h-4 mr-1" />
                  Enregistrer
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="py-6">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Wallet className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground font-medium">Solde de la Caisse</p>
                    <p
                      className={`text-4xl font-extrabold text-foreground tracking-tight ${balancePulse ? "animate-balance-pulse" : ""}`}
                      data-testid="text-balance"
                    >
                      {formatMontant(animatedBalance)}
                    </p>
                  </div>
                </div>
                {isAdmin && (
                  <Button variant="destructive" onClick={() => setShowResetModal(true)} data-testid="button-reset-caisse">
                    <RotateCcw className="w-4 h-4 mr-1" />
                    Vider la Caisse
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div
          className="rounded-lg shadow-sm overflow-hidden self-start lg:sticky lg:top-32 border"
          data-testid="postit-notes"
        >
          <div className="bg-muted px-3 py-2.5 flex items-center gap-2 border-b">
            <StickyNote className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">Notes</span>
            {saveStickyMutation.isPending && (
              <span className="text-[10px] text-muted-foreground ml-auto">Sauvegarde...</span>
            )}
          </div>
          <div className="bg-card">
            <textarea
              value={stickyContent}
              onChange={(e) => handleStickyChange(e.target.value)}
              placeholder="Écrire vos notes ici..."
              className="w-full h-[360px] p-3 text-sm bg-transparent text-foreground placeholder:text-muted-foreground focus:outline-none resize-none"
              data-testid="input-sticky-note"
            />
          </div>
        </div>
      </div>

      <Dialog open={showResetModal} onOpenChange={(open) => { setShowResetModal(open); if (!open) setResetConfirmText(""); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Vider la Caisse
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Êtes-vous sûr de vouloir vider la caisse ?
              Le solde actuel de <strong className="text-foreground">{formatMontant(balance)}</strong> sera remis à 0.
              Les données historiques sont conservées.
            </p>
            <div className="space-y-1.5">
              <Label className="text-xs">Tapez <strong>VIDER</strong> pour confirmer</Label>
              <Input
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="VIDER"
                className="font-mono"
                data-testid="input-reset-confirm"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => { setShowResetModal(false); setResetConfirmText(""); }}>Annuler</Button>
            <Button
              variant="destructive"
              onClick={() => resetMutation.mutate()}
              disabled={resetMutation.isPending || resetConfirmText !== "VIDER"}
              data-testid="button-confirm-reset"
            >
              {resetMutation.isPending ? "Remise à zéro..." : "Confirmer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
