import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { todayStr, formatDateFR, formatMontant, parseMontant } from "@/lib/helpers";
import { sendOrQueue, flushQueue, readQueue, onQueueChange, newClientRef, type PendingTx } from "@/lib/offline-queue";
import {
  Wallet, Lock, AlertTriangle, CalendarIcon, StickyNote, Delete, Undo2, CloudOff, History,
} from "lucide-react";
import type { Transaction, CaisseReset } from "@shared/schema";

type TxType = PendingTx["type"];
const TYPES: { id: TxType; label: string }[] = [
  { id: "Services", label: "Services" },
  { id: "Ventes", label: "Ventes" },
  { id: "Sortie", label: "Sortie" },
];
const UNDO_WINDOW_MS = 15 * 60 * 1000; // même délai que le serveur
const ECART_TOLERE = 2000; // 2 DT, en millimes

function heure(ts: string | Date | null | undefined) {
  return ts ? new Date(ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
}

export function TabCaisse() {
  const { isAdmin, user } = useAuth();
  const { toast } = useToast();
  const [date, setDate] = useState(todayStr());
  const [type, setType] = useState<TxType>("Services");
  const [montant, setMontant] = useState("");
  const [motif, setMotif] = useState("");
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState<PendingTx[]>(readQueue);
  const [showCloture, setShowCloture] = useState(false);
  const [balancePulse, setBalancePulse] = useState(false);
  const [stickyContent, setStickyContent] = useState("");
  const stickyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevBalanceRef = useRef<number | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  const { data: balance = 0 } = useQuery<number>({ queryKey: ["/api/caisse/balance"] });
  const { data: transactions = [] } = useQuery<Transaction[]>({ queryKey: ["/api/transactions"] });
  const animatedBalance = useAnimatedCounter(balance, 800);

  useEffect(() => {
    if (prevBalanceRef.current !== null && prevBalanceRef.current !== balance) {
      setBalancePulse(true);
      const timer = setTimeout(() => setBalancePulse(false), 600);
      prevBalanceRef.current = balance;
      return () => clearTimeout(timer);
    }
    prevBalanceRef.current = balance;
  }, [balance]);

  // File hors ligne : affichée dans l'historique, renvoyée au retour du réseau
  useEffect(() => {
    const refresh = () => setPending(readQueue());
    const off = onQueueChange(refresh);
    const flush = () => flushQueue().then(n => { if (n) toast({ title: `${n} saisie(s) hors ligne envoyée(s)` }); });
    window.addEventListener("online", flush);
    const timer = setInterval(flush, 30_000);
    flush();
    return () => { off(); window.removeEventListener("online", flush); clearInterval(timer); };
  }, [toast]);

  const { data: stickyData } = useQuery<{ content: string }>({ queryKey: ["/api/sticky-note"] });
  useEffect(() => {
    if (stickyData?.content !== undefined) setStickyContent(stickyData.content);
  }, [stickyData]);

  // Pas de rechargement après sauvegarde : il remplaçait le texte tapé entre-temps par l'ancienne version.
  const saveStickyMutation = useMutation({
    mutationFn: async (content: string) => { await apiRequest("PUT", "/api/sticky-note", { content }); },
    onError: () => toast({ title: "Notes non sauvegardées", description: "Vérifiez la connexion.", variant: "destructive" }),
  });
  const handleStickyChange = useCallback((value: string) => {
    setStickyContent(value);
    if (stickyTimerRef.current) clearTimeout(stickyTimerRef.current);
    stickyTimerRef.current = setTimeout(() => saveStickyMutation.mutate(value), 800);
  }, [saveStickyMutation]);

  const amount = parseMontant(montant);
  const valid = amount > 0 && (type !== "Sortie" || motif.trim().length > 0);

  const press = (key: string) => {
    if (key === "del") return setMontant(m => m.slice(0, -1));
    setMontant(m => {
      const next = key === "," ? (m.includes(",") ? m : (m || "0") + ",") : m + key;
      return /^\d{0,7}(,\d{0,3})?$/.test(next) ? next : m;
    });
  };

  const refreshCaisse = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
    queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
    queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || sending) return;
    setSending(true);
    const tx: PendingTx = {
      clientRef: newClientRef(), date, type, montant: amount,
      description: type === "Sortie" ? motif.trim() : type, savedAt: new Date().toISOString(),
    };
    try {
      const result = await sendOrQueue(tx);
      setMontant("");
      setMotif("");
      if (result === "queued") {
        toast({ title: "Hors ligne : saisie gardée", description: "Elle sera envoyée dès le retour du réseau." });
      } else {
        refreshCaisse();
        toast({ title: type === "Sortie" ? `Sortie de ${formatMontant(amount)} enregistrée` : `${formatMontant(amount)} enregistrés en ${type}` });
      }
    } catch (err) {
      toast({ title: "Saisie refusée", description: (err as Error).message, variant: "destructive" });
    } finally {
      setSending(false);
      amountRef.current?.focus();
    }
  };

  const today = todayStr();
  const todayTx = useMemo(
    () => transactions.filter(t => t.date === today).sort((a, b) => b.id - a.id),
    [transactions, today],
  );
  const canUndo = (t: Transaction) =>
    isAdmin || (t.createdBy === user?.username && !!t.createdAt && Date.now() - new Date(t.createdAt).getTime() < UNDO_WINDOW_MS);

  const undoMutation = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/transactions/${id}`); },
    onSuccess: () => { refreshCaisse(); toast({ title: "Saisie annulée" }); },
    onError: (err: Error) => toast({ title: "Annulation impossible", description: err.message.replace(/^\d+: /, ""), variant: "destructive" }),
  });

  const submitLabel = !valid
    ? type === "Sortie" && amount > 0 ? "Indiquez le motif" : "Saisissez un montant"
    : type === "Sortie" ? `Sortir ${formatMontant(amount)}` : `Encaisser ${formatMontant(amount)}`;

  return (
    <div className="animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="flex flex-col gap-6">
          <Card>
            <CardContent className="py-5">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Wallet className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground font-medium">Solde de la caisse</p>
                    <p className={`text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight tabular-nums whitespace-nowrap ${balancePulse ? "animate-balance-pulse" : ""}`} data-testid="text-balance" aria-live="polite">
                      {formatMontant(animatedBalance)}
                    </p>
                  </div>
                </div>
                {isAdmin && (
                  <Button variant="outline" className="min-h-11" onClick={() => setShowCloture(true)} data-testid="button-reset-caisse">
                    <Lock className="w-4 h-4 mr-1" aria-hidden="true" />
                    Clôturer la journée
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="py-5">
              <form onSubmit={handleSubmit} className="space-y-3" aria-label="Saisie de caisse">
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Type de saisie">
                  {TYPES.map(t => (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={type === t.id}
                      onClick={() => setType(t.id)}
                      className={`min-h-11 rounded-lg border text-sm font-semibold transition-colors ${type === t.id
                        ? t.id === "Sortie" ? "bg-red-50 border-red-400 text-red-800 dark:bg-red-950/40 dark:text-red-200" : "bg-amber-50 border-amber-500 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
                        : "bg-card hover:bg-muted"}`}
                      data-testid={`type-${t.id}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <Label htmlFor="montant-saisie" className="text-xs text-muted-foreground">Montant (DT)</Label>
                    <Input
                      id="montant-saisie"
                      ref={amountRef}
                      inputMode="decimal"
                      autoComplete="off"
                      value={montant}
                      onChange={(e) => setMontant(e.target.value.replace(".", ","))}
                      placeholder="0,000"
                      className="h-14 text-3xl font-extrabold text-right tabular-nums border-0 border-b-2 border-amber-500 rounded-none focus-visible:ring-0 focus-visible:border-primary"
                      aria-invalid={montant !== "" && !(amount > 0)}
                      data-testid="input-tx-montant"
                    />
                  </div>
                  <div className="w-[9.5rem]">
                    <Label htmlFor="date-saisie" className="text-xs text-muted-foreground flex items-center gap-1">
                      <CalendarIcon className="w-3.5 h-3.5" aria-hidden="true" />Date
                    </Label>
                    <Input id="date-saisie" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-11" data-testid="input-tx-date" />
                  </div>
                </div>

                {type === "Sortie" && (
                  <div>
                    <Label htmlFor="motif-sortie" className="text-xs">Motif de la sortie</Label>
                    <Input id="motif-sortie" value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex : achat ramettes chez le grossiste" className="h-11" maxLength={200} data-testid="input-sortie-motif" />
                    <p className="text-xs text-muted-foreground mt-1">Déduite du solde et comptée dans les dépenses du mois. Un acompte salarié se saisit plutôt dans Dépenses.</p>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 lg:hidden" aria-label="Pavé numérique">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "del"].map(k => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => press(k)}
                      className="h-12 rounded-lg border bg-card text-xl font-bold active:bg-muted"
                      aria-label={k === "del" ? "Effacer le dernier chiffre" : k === "," ? "Virgule" : k}
                    >
                      {k === "del" ? <Delete className="w-5 h-5 mx-auto" aria-hidden="true" /> : k}
                    </button>
                  ))}
                </div>

                <Button
                  type="submit"
                  className={`w-full min-h-12 text-base ${type === "Sortie" ? "bg-red-700 hover:bg-red-800 text-white" : "bg-primary text-primary-foreground"}`}
                  disabled={!valid || sending}
                  data-testid="button-add-tx"
                >
                  {sending ? "Envoi…" : submitLabel}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <History className="w-4 h-4" aria-hidden="true" />
                Saisies du jour
                <span className="ml-auto text-sm font-normal text-muted-foreground tabular-nums">{todayTx.length + pending.length}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {todayTx.length === 0 && pending.length === 0 ? (
                <p className="text-sm text-muted-foreground py-3">Aucune saisie aujourd'hui.</p>
              ) : (
                <ul className="divide-y text-sm" data-testid="list-today">
                  {pending.map(p => (
                    <li key={p.clientRef} className="flex items-center gap-3 py-2 text-muted-foreground">
                      <CloudOff className="w-4 h-4 shrink-0" aria-label="En attente de réseau" />
                      <span className="flex-1 min-w-0 truncate">{heure(p.savedAt)} · {p.type === "Sortie" ? p.description : p.type} · en attente</span>
                      <b className="tabular-nums whitespace-nowrap">{p.type === "Sortie" ? "−" : ""}{formatMontant(p.montant)}</b>
                    </li>
                  ))}
                  {todayTx.slice(0, 30).map(t => (
                    <li key={t.id} className="flex items-center gap-3 py-2">
                      <span className="flex-1 min-w-0 truncate">
                        <span className="text-muted-foreground tabular-nums">{heure(t.createdAt)}</span>
                        {" · "}{t.type === "Sortie" ? `Sortie : ${t.description}` : t.type}
                        <span className="text-muted-foreground"> · {t.createdBy}</span>
                      </span>
                      <b className={`tabular-nums whitespace-nowrap ${t.montant < 0 ? "text-red-700 dark:text-red-400" : ""}`}>{formatMontant(t.montant)}</b>
                      {canUndo(t) ? (
                        <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" onClick={() => undoMutation.mutate(t.id)} disabled={undoMutation.isPending} aria-label={`Annuler la saisie de ${formatMontant(t.montant)}`}>
                          <Undo2 className="w-4 h-4" aria-hidden="true" />
                        </Button>
                      ) : <span className="w-11 shrink-0" />}
                    </li>
                  ))}
                </ul>
              )}
              {!isAdmin && <p className="text-xs text-muted-foreground mt-2">Vous pouvez annuler vos propres saisies pendant 15 minutes.</p>}
            </CardContent>
          </Card>
        </div>

        <div className="rounded-lg shadow-sm overflow-hidden self-start lg:sticky lg:top-32 border" data-testid="postit-notes">
          <div className="bg-muted px-3 py-2.5 flex items-center gap-2 border-b">
            <StickyNote className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="sticky-note" className="text-sm font-semibold text-foreground">Notes</label>
            {saveStickyMutation.isPending && <span className="text-xs text-muted-foreground ml-auto">Sauvegarde…</span>}
          </div>
          <div className="bg-card">
            <textarea
              id="sticky-note"
              value={stickyContent}
              onChange={(e) => handleStickyChange(e.target.value)}
              placeholder="Écrire vos notes ici…"
              className="w-full h-[360px] p-3 text-base bg-transparent text-foreground placeholder:text-muted-foreground focus:outline-none resize-none"
              data-testid="input-sticky-note"
            />
          </div>
        </div>
      </div>

      {showCloture && <ClotureDialog balance={balance} onClose={() => setShowCloture(false)} />}
    </div>
  );
}

// Clôture : on compte les espèces, l'écart avec le solde calculé est enregistré, puis le solde repart à zéro.
function ClotureDialog({ balance, onClose }: { balance: number; onClose: () => void }) {
  const { toast } = useToast();
  const [especes, setEspeces] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const counted = parseMontant(especes);
  const ecart = counted >= 0 ? counted - balance : NaN;
  const needsComment = Math.abs(ecart) > ECART_TOLERE;
  const canSubmit = counted >= 0 && (!needsComment || commentaire.trim().length > 0);

  const { data: clotures = [] } = useQuery<CaisseReset[]>({ queryKey: ["/api/caisse/clotures"] });

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/caisse/reset", { especesComptees: counted, commentaire: commentaire.trim() });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/caisse/clotures"] });
      toast({ title: "Journée clôturée", description: `Écart enregistré : ${formatMontant(ecart)}` });
      onClose();
    },
    onError: (err: Error) => toast({ title: "Clôture refusée", description: err.message.replace(/^\d+: /, ""), variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Lock className="w-5 h-5" aria-hidden="true" />Clôturer la journée</DialogTitle>
          <DialogDescription>Comptez les espèces dans le tiroir. Le solde repart ensuite de zéro ; l'historique est conservé.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 font-normal">
          <div className="flex justify-between text-sm border-b border-dotted pb-2">
            <span>Solde théorique</span><b className="tabular-nums">{formatMontant(balance)}</b>
          </div>
          <div>
            <Label htmlFor="especes" className="text-sm">Espèces comptées (DT)</Label>
            <Input id="especes" inputMode="decimal" autoComplete="off" value={especes} onChange={(e) => setEspeces(e.target.value)} placeholder="0,000" className="h-12 text-xl text-right tabular-nums" data-testid="input-especes" />
          </div>
          {counted >= 0 && (
            <div className={`flex justify-between rounded-md p-3 font-semibold ${ecart === 0 ? "bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-200" : needsComment ? "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200" : "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"}`} aria-live="polite">
              <span>Écart</span><span className="tabular-nums">{ecart > 0 ? "+" : ""}{formatMontant(ecart)}</span>
            </div>
          )}
          <div>
            <Label htmlFor="commentaire" className="text-sm">Commentaire {needsComment ? "(obligatoire : écart de plus de 2 DT)" : "(facultatif)"}</Label>
            <Input id="commentaire" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} maxLength={500} className="h-11" aria-invalid={needsComment && !commentaire.trim()} />
          </div>
          {clotures.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer py-2 font-medium">Dernières clôtures</summary>
              <ul className="divide-y">
                {clotures.slice(0, 10).map(c => {
                  const e = c.especesComptees != null && c.soldeTheorique != null ? c.especesComptees - c.soldeTheorique : null;
                  return (
                    <li key={c.id} className="py-2 flex justify-between gap-2">
                      <span className="min-w-0">
                        {formatDateFR(new Date(c.resetDate).toLocaleDateString("sv-SE"))} {heure(c.resetDate)} · {c.resetBy}
                        {c.commentaire && <span className="block text-xs text-muted-foreground truncate">{c.commentaire}</span>}
                      </span>
                      <span className={`tabular-nums whitespace-nowrap ${e && Math.abs(e) > ECART_TOLERE ? "text-red-700 dark:text-red-400 font-semibold" : "text-muted-foreground"}`}>
                        {e == null ? "remise à zéro" : `écart ${formatMontant(e)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
          {balance < 0 && (
            <p className="flex gap-2 text-sm text-red-700 dark:text-red-400"><AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />Solde négatif : vérifiez les sorties de caisse avant de clôturer.</p>
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="secondary" className="min-h-11" onClick={onClose}>Annuler</Button>
          <Button className="min-h-11" onClick={() => mutation.mutate()} disabled={!canSubmit || mutation.isPending} data-testid="button-confirm-reset">
            {mutation.isPending ? "Clôture…" : "Clôturer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
