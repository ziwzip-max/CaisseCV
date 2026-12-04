import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { todayStr, formatDateFR, formatMontant, getMonthName, getCurrentMonthYear, dateMatchesMonth, yearOptions, fmtDT, parseMontant, toInputDT } from "@/lib/helpers";
import { useEmployee } from "@/lib/employee";
import { exportTableToCSV, printTable } from "@/lib/export";
import { Plus, Pencil, Trash2, Receipt, Briefcase, Calculator, FileText, FileSpreadsheet, CheckCircle2, Clock, User } from "lucide-react";
import { useUndoDelete } from "@/hooks/use-undo-delete";
import type { Facture, Salaire, SalaryConfig, SalaryPayment } from "@shared/schema";

export function TabDepenses() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const { month: curMonth, year: curYear } = getCurrentMonthYear();
  const [selMonth, setSelMonth] = useState(curMonth);
  const [selYear, setSelYear] = useState(curYear);

  const { data: allFactures = [] } = useQuery<Facture[]>({ queryKey: ["/api/factures"] });
  const { data: allSalaires = [] } = useQuery<Salaire[]>({ queryKey: ["/api/salaires"] });

  const factures = allFactures.filter(f => dateMatchesMonth(f.dateFact, selMonth, selYear));
  const salaires = allSalaires.filter(s => dateMatchesMonth(s.date, selMonth, selYear));
  const totalFactures = factures.reduce((s, f) => s + f.montantTtc, 0);
  const totalSalaires = salaires.reduce((s, a) => s + a.montant, 0);
  const totalDepenses = totalFactures + totalSalaires;
  const { employe } = useEmployee();
  const salairesEmploye = salaires.filter(s => s.employe === employe);

  const exportPDF = () => {
    const headers = ["Section", "Détail", "Montant (DT)"];
    const rows: string[][] = [];
    factures.forEach(f => rows.push(["Facture", `${f.ref} — ${f.fournisseur}`, fmtDT(f.montantTtc)]));
    salaires.forEach(s => rows.push(["Salaire", `${s.employe} — ${s.motif}`, fmtDT(s.montant)]));
    const summary = [["", "TOTAL DÉPENSES", formatMontant(totalDepenses)]];
    printTable(`Dépenses — ${getMonthName(selMonth)} ${selYear}`, headers, rows, summary, "");
  };

  const exportExcel = () => {
    const headers = ["Section", "Détail", "Montant (DT)"];
    const rows: string[][] = [];
    factures.forEach(f => rows.push(["Facture", `${f.ref} — ${f.fournisseur}`, fmtDT(f.montantTtc)]));
    salaires.forEach(s => rows.push(["Salaire", `${s.employe} — ${s.motif}`, fmtDT(s.montant)]));
    const summary = [["", "TOTAL DÉPENSES", formatMontant(totalDepenses)]];
    exportTableToCSV(`Dépenses — ${getMonthName(selMonth)} ${selYear}`, headers, rows, summary, `registre_depenses_${selMonth + 1}_${selYear}.csv`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            Dépenses
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={exportPDF} data-testid="button-export-pdf-depenses">
            <FileText className="w-3.5 h-3.5 mr-1" />
            PDF
          </Button>
          <Button size="sm" variant="outline" onClick={exportExcel} data-testid="button-export-excel-depenses">
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
            Excel
          </Button>
          <Select value={String(selMonth)} onValueChange={(v) => setSelMonth(parseInt(v))}>
            <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => (
                <SelectItem key={i} value={String(i)}>{getMonthName(i)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(selYear)} onValueChange={(v) => setSelYear(parseInt(v))}>
            <SelectTrigger className="w-[90px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {yearOptions().map(y => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <FacturesSection factures={factures} isAdmin={isAdmin} toast={toast} />

      <SalairesSection employe={employe} salaires={salairesEmploye} totalSalaires={salairesEmploye.reduce((s, a) => s + a.montant, 0)} isAdmin={isAdmin} toast={toast} selMonth={selMonth} selYear={selYear} />

      <Card className="bg-muted/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Calculator className="w-4 h-4" />
            Récapitulatif des Dépenses — {getMonthName(selMonth)} {selYear}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span>Total Factures</span><span className="font-medium">{formatMontant(totalFactures)}</span></div>
            <div className="flex justify-between"><span>Total Salaires/Acomptes</span><span className="font-medium">{formatMontant(totalSalaires)}</span></div>
            <div className="border-t pt-2 flex justify-between font-bold text-base">
              <span>TOTAL DÉPENSES DU MOIS</span>
              <span className="text-red-600 dark:text-red-400" data-testid="text-total-depenses">{formatMontant(totalDepenses)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function FacturesSection({ factures, isAdmin, toast }: { factures: Facture[]; isAdmin: boolean; toast: any }) {
  const [ref, setRef] = useState("");
  const [dateFact, setDateFact] = useState(todayStr());
  const [fournisseur, setFournisseur] = useState("");
  const [matricule, setMatricule] = useState("");
  const [montantTtc, setMontantTtc] = useState("");
  const [datePaiement, setDatePaiement] = useState(todayStr());
  const [note, setNote] = useState("");
  const [editingFacture, setEditingFacture] = useState<Facture | null>(null);

  const addMutation = useMutation({
    mutationFn: async (data: any) => { await apiRequest("POST", "/api/factures", data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/factures"] });
      setRef(""); setFournisseur(""); setMatricule(""); setMontantTtc(""); setNote("");
      toast({ title: "Facture ajoutée", description: "La facture a été enregistrée avec succès." });
    },
    onError: (error: Error) => toast({ title: "Erreur lors de l'ajout de la facture", description: error.message || "Impossible d'ajouter la facture. Veuillez réessayer.", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: any) => { await apiRequest("PUT", `/api/factures/${id}`, data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/factures"] });
      setEditingFacture(null);
      toast({ title: "Facture modifiée", description: "Les modifications ont été enregistrées." });
    },
    onError: (error: Error) => toast({ title: "Erreur lors de la modification", description: error.message || "Impossible de modifier la facture. Veuillez réessayer.", variant: "destructive" }),
  });

  const { deleteWithUndo: undoDeleteFacture } = useUndoDelete({
    endpoint: "/api/factures",
    invalidateKeys: ["/api/factures"],
    entityName: "Facture",
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const m = parseMontant(montantTtc);
    if (!(m > 0)) return;
    addMutation.mutate({ ref, dateFact, fournisseur, matricule, montantTtc: m, datePaiement, note: note || null });
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Receipt className="w-4 h-4" />
            Factures d'Achats
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div className="space-y-1"><Label className="text-xs">Réf Fact</Label><Input value={ref} onChange={(e) => setRef(e.target.value)} required data-testid="input-fact-ref" /></div>
            <div className="space-y-1"><Label className="text-xs">Date Fact</Label><Input type="date" value={dateFact} onChange={(e) => setDateFact(e.target.value)} data-testid="input-fact-date" /></div>
            <div className="space-y-1"><Label className="text-xs">Fournisseur</Label><Input value={fournisseur} onChange={(e) => setFournisseur(e.target.value)} required data-testid="input-fact-fournisseur" /></div>
            <div className="space-y-1"><Label className="text-xs">Matricule</Label><Input value={matricule} onChange={(e) => setMatricule(e.target.value)} required data-testid="input-fact-matricule" /></div>
            <div className="space-y-1"><Label className="text-xs">Montant TTC (DT)</Label><Input type="number" min="0.001" step="0.001" inputMode="decimal" value={montantTtc} onChange={(e) => setMontantTtc(e.target.value)} required data-testid="input-fact-montant" /></div>
            <div className="space-y-1"><Label className="text-xs">Date Paiement</Label><Input type="date" value={datePaiement} onChange={(e) => setDatePaiement(e.target.value)} data-testid="input-fact-paiement" /></div>
            <div className="space-y-1"><Label className="text-xs">Note</Label><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optionnel" data-testid="input-fact-note" /></div>
            <Button type="submit" className="bg-primary text-primary-foreground" disabled={addMutation.isPending} data-testid="button-add-facture">
              <Plus className="w-4 h-4 mr-1" />
              Ajouter Facture
            </Button>
          </form>

          {factures.length === 0 ? (
            <p className="text-center text-muted-foreground py-4 text-sm">Aucune facture pour ce mois</p>
          ) : (
            <div className="overflow-x-auto -mx-6">
              <table className="w-full min-w-[800px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-4 py-2 font-medium">Réf</th>
                    <th className="text-left px-4 py-2 font-medium">Date</th>
                    <th className="text-left px-4 py-2 font-medium">Fournisseur</th>
                    <th className="text-left px-4 py-2 font-medium">Matricule</th>
                    <th className="text-right px-4 py-2 font-medium">Montant TTC</th>
                    <th className="text-left px-4 py-2 font-medium">Paiement</th>
                    <th className="text-left px-4 py-2 font-medium">Note</th>
                    {isAdmin && <th className="text-center px-4 py-2 font-medium">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {factures.map((f) => (
                    <tr key={f.id} className="border-b last:border-b-0">
                      <td className="px-4 py-2.5">{f.ref}</td>
                      <td className="px-4 py-2.5">{formatDateFR(f.dateFact)}</td>
                      <td className="px-4 py-2.5">{f.fournisseur}</td>
                      <td className="px-4 py-2.5">{f.matricule}</td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums whitespace-nowrap">{formatMontant(f.montantTtc)}</td>
                      <td className="px-4 py-2.5">{formatDateFR(f.datePaiement)}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{f.note || "—"}</td>
                      {isAdmin && (
                        <td className="px-4 py-2.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button size="icon" variant="ghost" onClick={() => setEditingFacture(f)} aria-label={`Modifier la facture ${f.ref}`}><Pencil className="w-3.5 h-3.5" /></Button>
                            <Button size="icon" variant="ghost" onClick={() => undoDeleteFacture(f.id, f)} aria-label={`Supprimer la facture ${f.ref}`}><Trash2 className="w-3.5 h-3.5 text-destructive" /></Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {editingFacture && (
        <Dialog open onOpenChange={() => setEditingFacture(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Modifier la Facture</DialogTitle></DialogHeader>
            <EditFactureForm facture={editingFacture} onSave={(data) => updateMutation.mutate(data)} loading={updateMutation.isPending} onClose={() => setEditingFacture(null)} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function EditFactureForm({ facture, onSave, loading, onClose }: { facture: Facture; onSave: (data: any) => void; loading: boolean; onClose: () => void }) {
  const [ref, setRef] = useState(facture.ref);
  const [dateFact, setDateFact] = useState(facture.dateFact);
  const [fournisseur, setFournisseur] = useState(facture.fournisseur);
  const [matricule, setMatricule] = useState(facture.matricule);
  const [montantTtc, setMontantTtc] = useState(toInputDT(facture.montantTtc));
  const [datePaiement, setDatePaiement] = useState(facture.datePaiement);
  const [note, setNote] = useState(facture.note || "");

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1"><Label className="text-xs">Réf Fact</Label><Input value={ref} onChange={(e) => setRef(e.target.value)} /></div>
        <div className="space-y-1"><Label className="text-xs">Date Fact</Label><Input type="date" value={dateFact} onChange={(e) => setDateFact(e.target.value)} /></div>
        <div className="space-y-1"><Label className="text-xs">Fournisseur</Label><Input value={fournisseur} onChange={(e) => setFournisseur(e.target.value)} /></div>
        <div className="space-y-1"><Label className="text-xs">Matricule</Label><Input value={matricule} onChange={(e) => setMatricule(e.target.value)} /></div>
        <div className="space-y-1"><Label className="text-xs">Montant TTC (DT)</Label><Input type="number" min="0.001" step="0.001" inputMode="decimal" value={montantTtc} onChange={(e) => setMontantTtc(e.target.value)} /></div>
        <div className="space-y-1"><Label className="text-xs">Date Paiement</Label><Input type="date" value={datePaiement} onChange={(e) => setDatePaiement(e.target.value)} /></div>
      </div>
      <div className="space-y-1"><Label className="text-xs">Note</Label><Input value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <DialogFooter className="gap-2 sm:gap-0">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <Button className="bg-primary text-primary-foreground" onClick={() => onSave({ id: facture.id, ref, dateFact, fournisseur, matricule, montantTtc: parseMontant(montantTtc), datePaiement, note: note || null })} disabled={loading}>
          {loading ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </DialogFooter>
    </div>
  );
}

function SalairesSection({ employe, salaires, totalSalaires, isAdmin, toast, selMonth, selYear }: {
  employe: string; salaires: Salaire[]; totalSalaires: number; isAdmin: boolean; toast: any; selMonth: number; selYear: number;
}) {
  const [date, setDate] = useState(todayStr());
  const [motif, setMotif] = useState("");
  const [montant, setMontant] = useState("");
  const [editingSalaire, setEditingSalaire] = useState<Salaire | null>(null);
  const [salaryInput, setSalaryInput] = useState("");

  const moisStr = `${selYear}-${String(selMonth + 1).padStart(2, "0")}`;

  const { data: salaryConfigs = [] } = useQuery<SalaryConfig[]>({ queryKey: ["/api/salary-config"] });
  const { data: allPayments = [] } = useQuery<SalaryPayment[]>({ queryKey: ["/api/salary-payments"] });

  const currentSalaryConfig = salaryConfigs.find(sc => sc.employe === employe);
  const currentSalary = currentSalaryConfig?.salaireMensuel || 0;
  const remainingSalary = currentSalary - totalSalaires;

  const currentPayment = allPayments.find(p => p.employe === employe && p.mois === moisStr);

  const [vireDateInput, setVireDateInput] = useState("");

  const salaryConfigMutation = useMutation({
    mutationFn: async (data: any) => { await apiRequest("POST", "/api/salary-config", data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/salary-config"] });
      setSalaryInput("");
      toast({ title: "Salaire mensuel défini", description: "La configuration du salaire a été mise à jour." });
    },
    onError: (error: Error) => toast({ title: "Erreur de configuration", description: error.message || "Impossible de définir le salaire mensuel. Veuillez réessayer.", variant: "destructive" }),
  });

  const paymentMutation = useMutation({
    mutationFn: async (data: any) => { await apiRequest("POST", "/api/salary-payments", data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/salary-payments"] });
      toast({ title: "Statut de virement mis à jour" });
    },
    onError: (error: Error) => toast({ title: "Erreur", description: error.message, variant: "destructive" }),
  });

  const handleSetSalary = (e: React.FormEvent) => {
    e.preventDefault();
    const salaryAmount = parseMontant(salaryInput);
    if (!(salaryAmount > 0)) return;
    salaryConfigMutation.mutate({ employe, salaireMensuel: salaryAmount });
  };

  const handleToggleVire = () => {
    const newVire = !currentPayment?.vire;
    paymentMutation.mutate({
      employe,
      mois: moisStr,
      vire: newVire,
      dateVirement: newVire ? (vireDateInput || todayStr()) : null,
    });
  };

  const addMutation = useMutation({
    mutationFn: async (data: any) => { await apiRequest("POST", "/api/salaires", data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/salaires"] });
      setMotif(""); setMontant("");
      toast({ title: "Acompte ajouté", description: "L'acompte a été enregistré avec succès." });
    },
    onError: (error: Error) => toast({ title: "Erreur lors de l'ajout de l'acompte", description: error.message || "Impossible d'ajouter l'acompte. Veuillez réessayer.", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: any) => { await apiRequest("PUT", `/api/salaires/${id}`, data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/salaires"] });
      setEditingSalaire(null);
      toast({ title: "Acompte modifié", description: "Les modifications ont été enregistrées." });
    },
    onError: (error: Error) => toast({ title: "Erreur lors de la modification", description: error.message || "Impossible de modifier l'acompte. Veuillez réessayer.", variant: "destructive" }),
  });

  const { deleteWithUndo: undoDeleteSalaire } = useUndoDelete({
    endpoint: "/api/salaires",
    invalidateKeys: ["/api/salaires"],
    entityName: "Acompte",
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const m = parseMontant(montant);
    if (!(m > 0)) return;
    addMutation.mutate({ date, motif, montant: m, employe });
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Calculator className="w-4 h-4" />
            Configuration Salaire Mensuel
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              {isAdmin ? (
                <form onSubmit={handleSetSalary} className="flex flex-col sm:flex-row gap-3 items-end">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs">Salaire mensuel (DT)</Label>
                    <Input
                      type="number" min="0.001" step="0.001" inputMode="decimal"
                      value={salaryInput}
                      onChange={(e) => setSalaryInput(e.target.value)}
                      placeholder="Entrez le salaire mensuel"
                      data-testid="input-salary-config"
                    />
                  </div>
                  <Button type="submit" className="bg-primary text-primary-foreground" disabled={salaryConfigMutation.isPending} data-testid="button-set-salary">
                    Définir
                  </Button>
                </form>
              ) : null}
              <div className="text-sm space-y-2 p-3 bg-muted/40 rounded-md border">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Salaire mensuel:</span>
                  <span className="font-medium">{formatMontant(currentSalary)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Acomptes versés:</span>
                  <span className="font-medium">{formatMontant(totalSalaires)}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t">
                  <span className="text-muted-foreground">Reste à percevoir:</span>
                  <span
                    className={`font-bold ${remainingSalary > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
                    data-testid="text-remaining-salary"
                  >
                    {formatMontant(remainingSalary)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-sm font-medium text-muted-foreground border-b pb-2">
                Virement du Salaire — {getMonthName(selMonth)} {selYear}
              </div>
              {currentPayment?.vire ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
                    <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-green-700 dark:text-green-400">Salaire versé</p>
                      {currentPayment.dateVirement && (
                        <p className="text-xs text-green-600 dark:text-green-500">le {formatDateFR(currentPayment.dateVirement)}</p>
                      )}
                    </div>
                  </div>
                  {isAdmin && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleToggleVire}
                      disabled={paymentMutation.isPending}
                      className="w-full"
                    >
                      Annuler le virement
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800">
                    <Clock className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                    <p className="text-sm font-semibold text-orange-700 dark:text-orange-400">En attente de virement</p>
                  </div>
                  {isAdmin && (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Date du virement</Label>
                        <Input
                          type="date"
                          value={vireDateInput}
                          onChange={(e) => setVireDateInput(e.target.value)}
                          placeholder={todayStr()}
                        />
                      </div>
                      <Button
                        className="w-full bg-primary text-primary-foreground"
                        size="sm"
                        onClick={handleToggleVire}
                        disabled={paymentMutation.isPending}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        Marquer comme viré
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Briefcase className="w-4 h-4" />
            Suivi des Acomptes — <span className="capitalize">{employe}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div className="space-y-1"><Label className="text-xs">Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-salaire-date" /></div>
            <div className="space-y-1"><Label className="text-xs">Motif</Label><Input value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex: Acompte semaine 1" required data-testid="input-salaire-motif" /></div>
            <div className="space-y-1"><Label className="text-xs">Montant (DT)</Label><Input type="number" min="0.001" step="0.001" inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} required data-testid="input-salaire-montant" /></div>
            <Button type="submit" className="bg-primary text-primary-foreground" disabled={addMutation.isPending} data-testid="button-add-salaire">
              <Plus className="w-4 h-4 mr-1" />
              Ajouter Acompte
            </Button>
          </form>

          {salaires.length === 0 ? (
            <p className="text-center text-muted-foreground py-4 text-sm">Aucun acompte pour ce mois</p>
          ) : (
            <div className="overflow-x-auto -mx-6">
              <table className="w-full min-w-[500px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-4 py-2 font-medium">Date</th>
                    <th className="text-left px-4 py-2 font-medium">Motif</th>
                    <th className="text-right px-4 py-2 font-medium">Montant (DT)</th>
                    {isAdmin && <th className="text-center px-4 py-2 font-medium">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {salaires.map((s) => (
                    <tr key={s.id} className="border-b last:border-b-0">
                      <td className="px-4 py-2.5">{formatDateFR(s.date)}</td>
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-1.5">
                          {s.motif}
                          {s.saisieParEmploye && (
                            <span title="Saisi par l'employé">
                              <User className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums whitespace-nowrap">{formatMontant(s.montant)}</td>
                      {isAdmin && (
                        <td className="px-4 py-2.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button size="icon" variant="ghost" onClick={() => setEditingSalaire(s)} aria-label={`Modifier l'acompte ${s.motif}`}><Pencil className="w-3.5 h-3.5" /></Button>
                            <Button size="icon" variant="ghost" onClick={() => undoDeleteSalaire(s.id, s)} aria-label={`Supprimer l'acompte ${s.motif}`}><Trash2 className="w-3.5 h-3.5 text-destructive" /></Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-3 rounded-lg bg-muted/50 border text-sm">
            <span className="text-muted-foreground">Total acomptes versés ce mois : </span>
            <span className="font-bold" data-testid="text-total-salaires">{formatMontant(totalSalaires)}</span>
          </div>
        </CardContent>
      </Card>

      {editingSalaire && (
        <Dialog open onOpenChange={() => setEditingSalaire(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Modifier l'Acompte</DialogTitle></DialogHeader>
            <EditSalaireForm salaire={editingSalaire} onSave={(data) => updateMutation.mutate(data)} loading={updateMutation.isPending} onClose={() => setEditingSalaire(null)} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function EditSalaireForm({ salaire, onSave, loading, onClose }: { salaire: Salaire; onSave: (data: any) => void; loading: boolean; onClose: () => void }) {
  const [date, setDate] = useState(salaire.date);
  const [motif, setMotif] = useState(salaire.motif);
  const [montant, setMontant] = useState(toInputDT(salaire.montant));

  return (
    <div className="space-y-3">
      <div className="space-y-1"><Label className="text-xs">Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="space-y-1"><Label className="text-xs">Motif</Label><Input value={motif} onChange={(e) => setMotif(e.target.value)} /></div>
      <div className="space-y-1"><Label className="text-xs">Montant (DT)</Label><Input type="number" min="0.001" step="0.001" inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} /></div>
      <DialogFooter className="gap-2 sm:gap-0">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <Button className="bg-primary text-primary-foreground" onClick={() => onSave({ id: salaire.id, date, motif, montant: parseMontant(montant), employe: salaire.employe })} disabled={loading}>
          {loading ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </DialogFooter>
    </div>
  );
}
