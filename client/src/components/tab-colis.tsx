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
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { todayStr, formatDateFR, formatMontant, getMonthName, getCurrentMonthYear, dateMatchesMonth } from "@/lib/helpers";
import { exportTableToCSV, printTable } from "@/lib/export";
import { Plus, Pencil, Trash2, Package, AlertTriangle, Search, CalendarIcon, Tag, Coins, ListChecks, FileText, FileSpreadsheet } from "lucide-react";
import { useUndoDelete } from "@/hooks/use-undo-delete";
import type { Colis } from "@shared/schema";

export function TabColis() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const { month: curMonth, year: curYear } = getCurrentMonthYear();
  const [selMonth, setSelMonth] = useState(curMonth);
  const [selYear, setSelYear] = useState(curYear);
  const [searchQuery, setSearchQuery] = useState("");

  const [date, setDate] = useState(todayStr());
  const [designation, setDesignation] = useState("");
  const [prix, setPrix] = useState("");
  const [etat, setEtat] = useState("En cours");

  const [editingColis, setEditingColis] = useState<Colis | null>(null);
  const { data: allColis = [], isLoading } = useQuery<Colis[]>({
    queryKey: ["/api/colis"],
  });

  const addMutation = useMutation({
    mutationFn: async (data: any) => { await apiRequest("POST", "/api/colis", data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/colis"] });
      setDesignation("");
      setPrix("");
      setEtat("En cours");
      toast({ title: "Colis ajouté" });
    },
    onError: () => toast({ title: "Erreur", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: any) => { await apiRequest("PUT", `/api/colis/${id}`, data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/colis"] });
      setEditingColis(null);
      toast({ title: "Colis modifié" });
    },
    onError: () => toast({ title: "Erreur", variant: "destructive" }),
  });

  const { deleteWithUndo: undoDeleteColis } = useUndoDelete({
    endpoint: "/api/colis",
    invalidateKeys: ["/api/colis"],
    entityName: "Colis",
  });

  const updateEtatMutation = useMutation({
    mutationFn: async ({ id, etat, recupere }: { id: number; etat: string; recupere?: boolean }) => {
      await apiRequest("PATCH", `/api/colis/${id}/etat`, { etat, recupere });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/colis"] });
    },
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseInt(prix);
    if (!p || p < 1) return;
    addMutation.mutate({ date, designation, prix: p, etat, recupere: false });
  };

  const monthColis = allColis.filter(c => dateMatchesMonth(c.date, selMonth, selYear));
  const livres = monthColis.filter(c => c.etat === "Livré");
  const annulesNonRecup = monthColis.filter(c => c.etat === "Annulé" && !c.recupere);
  const sommeRecuperer = livres.reduce((s, c) => s + c.prix, 0);

  const exportPDF = () => {
    const headers = ["Date", "Désignation", "Prix (DT)", "État", "Récupéré"];
    const rows = allColis.map(c => [formatDateFR(c.date), c.designation, `${c.prix}`, c.etat, c.etat === "Annulé" ? (c.recupere ? "Oui" : "Non") : "—"]);
    printTable("Suivi des Colis", headers, rows, [], "");
  };

  const exportExcel = () => {
    const headers = ["Date", "Désignation", "Prix (DT)", "État", "Récupéré"];
    const rows = allColis.map(c => [formatDateFR(c.date), c.designation, `${c.prix}`, c.etat, c.etat === "Annulé" ? (c.recupere ? "Oui" : "Non") : "—"]);
    exportTableToCSV("Suivi des Colis", headers, rows, [], "registre_colis.csv");
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Package className="w-5 h-5" />
          Suivi des Colis
        </h2>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={exportPDF} data-testid="button-export-pdf-colis">
            <FileText className="w-3.5 h-3.5 mr-1" />
            PDF
          </Button>
          <Button size="sm" variant="outline" onClick={exportExcel} data-testid="button-export-excel-colis">
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
            Excel
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Ajouter un Colis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5 text-amber-500" />
                Date
              </Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-colis-date" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-purple-500" />
                Désignation article
              </Label>
              <Input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Ex: Cartouche encre" required data-testid="input-colis-designation" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                Prix article (DT)
              </Label>
              <Input type="number" min="1" value={prix} onChange={(e) => setPrix(e.target.value)} placeholder="0" required data-testid="input-colis-prix" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <ListChecks className="w-3.5 h-3.5 text-blue-500" />
                État
              </Label>
              <Select value={etat} onValueChange={setEtat}>
                <SelectTrigger data-testid="select-colis-etat"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="En cours">En cours</SelectItem>
                  <SelectItem value="Livré">Livré</SelectItem>
                  <SelectItem value="Annulé">Annulé</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="bg-amber-500 text-white" disabled={addMutation.isPending} data-testid="button-add-colis">
              <Plus className="w-4 h-4 mr-1" />
              Ajouter Colis
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="w-4 h-4" />
              Liste des Colis
            </CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher par désignation..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-sm"
                data-testid="input-search-colis"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" /></div>
          ) : allColis.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Aucun colis</p>
          ) : (() => {
            const filtered = allColis.filter(c =>
              c.designation.toLowerCase().includes(searchQuery.toLowerCase())
            );
            return filtered.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Aucun colis trouvé pour « {searchQuery} »</p>
            ) : (
            <div className="overflow-x-auto -mx-6">
              <table className="w-full min-w-[700px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-4 py-2 font-medium">Date</th>
                    <th className="text-left px-4 py-2 font-medium">Désignation</th>
                    <th className="text-right px-4 py-2 font-medium">Prix (DT)</th>
                    <th className="text-center px-4 py-2 font-medium">État</th>
                    <th className="text-center px-4 py-2 font-medium">Récupéré</th>
                    {isAdmin && <th className="text-center px-4 py-2 font-medium">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => (
                    <tr key={c.id} className="border-b last:border-b-0">
                      <td className="px-4 py-2.5">{formatDateFR(c.date)}</td>
                      <td className="px-4 py-2.5">{c.designation}</td>
                      <td className="px-4 py-2.5 text-right font-medium">{c.prix} DT</td>
                      <td className="px-4 py-2.5 text-center">
                        <Select
                          value={c.etat}
                          onValueChange={(val) => updateEtatMutation.mutate({ id: c.id, etat: val, recupere: val === "Annulé" ? c.recupere : false })}
                        >
                          <SelectTrigger className="w-[130px] mx-auto border-0 bg-transparent p-0 shadow-none">
                            <span className={`inline-block w-full text-center px-3 py-1 rounded-md text-xs font-semibold ${
                              c.etat === "En cours" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" :
                              c.etat === "Livré" ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" :
                              "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                            }`}>
                              {c.etat}
                            </span>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="En cours">
                              <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-blue-500" /> En cours</span>
                            </SelectItem>
                            <SelectItem value="Livré">
                              <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-green-500" /> Livré</span>
                            </SelectItem>
                            <SelectItem value="Annulé">
                              <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-red-500" /> Annulé</span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {c.etat === "Annulé" ? (
                          <div className="flex items-center justify-center gap-2">
                            <Switch
                              checked={c.recupere}
                              onCheckedChange={(checked) => updateEtatMutation.mutate({ id: c.id, etat: c.etat, recupere: checked })}
                              data-testid={`switch-recupere-${c.id}`}
                            />
                            <span className={`text-xs font-medium ${c.recupere ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}`}>
                              {c.recupere ? "Oui" : "Non"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-2.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button size="icon" variant="ghost" onClick={() => setEditingColis(c)} data-testid={`button-edit-colis-${c.id}`}>
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => undoDeleteColis(c.id, c)} data-testid={`button-delete-colis-${c.id}`}>
                              <Trash2 className="w-3.5 h-3.5 text-destructive" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            );
          })()}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-base">Récap Mensuel</CardTitle>
            <div className="flex items-center gap-2">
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
                  {[2026, 2027, 2028, 2029, 2030].map(y => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
              <p className="text-xs text-muted-foreground">Colis livrés ce mois</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-400" data-testid="text-colis-livres">{livres.length} colis</p>
            </div>
            <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
              <p className="text-xs text-muted-foreground">Somme à récupérer</p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-400" data-testid="text-somme-recuperer">{formatMontant(sommeRecuperer)}</p>
            </div>
            <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
              <p className="text-xs text-muted-foreground">Colis annulés non récupérés</p>
              <p className="text-2xl font-bold text-red-700 dark:text-red-400" data-testid="text-colis-annules">{annulesNonRecup.length} colis</p>
            </div>
          </div>
          {annulesNonRecup.length > 0 && (
            <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
              <div className="flex items-center gap-2 mb-2 text-red-700 dark:text-red-400 font-medium text-sm">
                <AlertTriangle className="w-4 h-4" />
                Colis annulés non récupérés
              </div>
              <ul className="space-y-1 text-sm text-red-600 dark:text-red-400">
                {annulesNonRecup.map(c => (
                  <li key={c.id}>- {c.designation} ({formatDateFR(c.date)})</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {editingColis && (
        <Dialog open onOpenChange={() => setEditingColis(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Modifier le Colis</DialogTitle></DialogHeader>
            <EditColisForm colis={editingColis} onSave={(data) => updateMutation.mutate(data)} loading={updateMutation.isPending} onClose={() => setEditingColis(null)} />
          </DialogContent>
        </Dialog>
      )}

    </div>
  );
}

function EditColisForm({ colis, onSave, loading, onClose }: { colis: Colis; onSave: (data: any) => void; loading: boolean; onClose: () => void }) {
  const [date, setDate] = useState(colis.date);
  const [designation, setDesignation] = useState(colis.designation);
  const [prix, setPrix] = useState(String(colis.prix));
  const [etat, setEtat] = useState(colis.etat);

  return (
    <div className="space-y-3">
      <div className="space-y-1"><Label className="text-xs">Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="space-y-1"><Label className="text-xs">Désignation</Label><Input value={designation} onChange={(e) => setDesignation(e.target.value)} /></div>
      <div className="space-y-1"><Label className="text-xs">Prix (DT)</Label><Input type="number" min="1" value={prix} onChange={(e) => setPrix(e.target.value)} /></div>
      <div className="space-y-1">
        <Label className="text-xs">État</Label>
        <Select value={etat} onValueChange={setEtat}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="En cours">En cours</SelectItem>
            <SelectItem value="Livré">Livré</SelectItem>
            <SelectItem value="Annulé">Annulé</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <DialogFooter className="gap-2 sm:gap-0">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <Button className="bg-amber-500 text-white" onClick={() => onSave({ id: colis.id, date, designation, prix: parseInt(prix), etat })} disabled={loading}>
          {loading ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </DialogFooter>
    </div>
  );
}
