import { useState, useMemo, useRef, useEffect } from "react";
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
import { todayStr, formatDateFR, formatMontant, getMonthName, getCurrentMonthYear, dateMatchesMonth, yearOptions, fmtDT, parseMontant, toInputDT } from "@/lib/helpers";
import { exportTableToCSV, printTable } from "@/lib/export";
import {
  Plus, Pencil, Trash2, Package, AlertTriangle, Search, CalendarIcon,
  Tag, Coins, ListChecks, FileText, FileSpreadsheet, ArrowUpDown, ArrowUp,
  ArrowDown, ChevronLeft, ChevronRight, Upload, CheckCircle2, History, TrendingUp, LayoutGrid, Rows3, Clock
} from "lucide-react";
import { useUndoDelete } from "@/hooks/use-undo-delete";
import type { Colis, ColisEncaissement } from "@shared/schema";

type SortKey = "date" | "designation" | "prix" | "etat";
type SortDir = "asc" | "desc";
const ROWS_PER_PAGE = 20;
const RETARD_JOURS = 7;
const VIEW_KEY = "caisse.colis.vue";

function joursDepuis(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Math.floor((Date.now() - new Date(y, m - 1, d).getTime()) / 86_400_000);
}

export function TabColis() {
  const { isAdmin, user } = useAuth();
  const { toast } = useToast();
  const { month: curMonth, year: curYear } = getCurrentMonthYear();
  const [selMonth, setSelMonth] = useState(curMonth);
  const [selYear, setSelYear] = useState(curYear);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"table" | "colonnes">(() => {
    try { return localStorage.getItem(VIEW_KEY) === "colonnes" ? "colonnes" : "table"; } catch { return "table"; }
  });
  const changeView = (v: "table" | "colonnes") => {
    setView(v);
    try { localStorage.setItem(VIEW_KEY, v); } catch {}
  };

  const [date, setDate] = useState(todayStr());
  const [designation, setDesignation] = useState("");
  const [prix, setPrix] = useState("");
  const [etat, setEtat] = useState("En cours");

  const [editingColis, setEditingColis] = useState<Colis | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [csvPreview, setCsvPreview] = useState<any[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: allColis = [], isLoading } = useQuery<Colis[]>({
    queryKey: ["/api/colis"],
  });

  const { data: allEncaissements = [] } = useQuery<ColisEncaissement[]>({
    queryKey: ["/api/colis-encaissements"],
  });

  const encaissementMutation = useMutation({
    mutationFn: async (data: { date: string; moisLabel: string }) => {
      await apiRequest("POST", "/api/colis-encaissements", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/colis-encaissements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/colis"] });
      toast({ title: "Encaissement enregistré", description: "Le solde a été remis à zéro." });
    },
    onError: (error: any) => toast({ title: "Erreur", description: error.message, variant: "destructive" }),
  });

  const addMutation = useMutation({
    mutationFn: async (data: any) => { await apiRequest("POST", "/api/colis", data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/colis"] });
      setDesignation("");
      setPrix("");
      setEtat("En cours");
      toast({ title: "Colis ajouté avec succès" });
    },
    onError: (error: any) => toast({ title: "Erreur lors de l'ajout", description: error.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: any) => { await apiRequest("PUT", `/api/colis/${id}`, data); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/colis"] });
      setEditingColis(null);
      toast({ title: "Colis modifié avec succès" });
    },
    onError: (error: any) => toast({ title: "Erreur", description: error.message, variant: "destructive" }),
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
    const p = parseMontant(prix);
    if (!(p > 0)) return;
    addMutation.mutate({ date, designation, prix: p, etat, recupere: false });
  };

  const filteredAndSorted = useMemo(() => {
    let filtered = [...allColis];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(c => c.designation.toLowerCase().includes(q));
    }
    if (filterStatus !== "all") filtered = filtered.filter(c => c.etat === filterStatus);
    if (filterDateFrom) filtered = filtered.filter(c => c.date >= filterDateFrom);
    if (filterDateTo) filtered = filtered.filter(c => c.date <= filterDateTo);

    filtered.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "date") cmp = a.date.localeCompare(b.date);
      else if (sortKey === "designation") cmp = a.designation.localeCompare(b.designation);
      else if (sortKey === "prix") cmp = a.prix - b.prix;
      else if (sortKey === "etat") cmp = a.etat.localeCompare(b.etat);
      return sortDir === "asc" ? cmp : -cmp;
    });
    return filtered;
  }, [allColis, searchQuery, filterStatus, filterDateFrom, filterDateTo, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / ROWS_PER_PAGE));
  const paginatedColis = filteredAndSorted.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE);

  useEffect(() => { setPage(1); }, [searchQuery, filterStatus, filterDateFrom, filterDateTo, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("desc"); }
    setPage(1);
  };

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <ArrowUpDown className="w-3 h-3 ml-1 opacity-30" />;
    return sortDir === "asc" ? <ArrowUp className="w-3 h-3 ml-1" /> : <ArrowDown className="w-3 h-3 ml-1" />;
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const { parseCSV } = await import("@/lib/csv-parser");
      const text = ev.target?.result as string;
      const parsed = parseCSV(text);
      if (parsed.length < 2) { setCsvErrors(["Le fichier est vide"]); return; }
      const rows: any[] = [];
      const errors: string[] = [];
      for (let i = 1; i < parsed.length; i++) {
        const cols = parsed[i];
        if (cols.length < 4) { errors.push(`Ligne ${i + 1}: pas assez de colonnes`); continue; }
        const [d, des, prixStr, et] = cols;
        const p = parseMontant(prixStr);
        if (!d.match(/^\d{4}-\d{2}-\d{2}$/)) { errors.push(`Ligne ${i + 1}: date invalide`); continue; }
        if (!des) { errors.push(`Ligne ${i + 1}: désignation vide`); continue; }
        if (!(p > 0)) { errors.push(`Ligne ${i + 1}: prix invalide`); continue; }
        const validEtat = ["En cours", "Livré", "Annulé"].includes(et) ? et : "En cours";
        rows.push({ date: d, designation: des, prix: p, etat: validEtat, recupere: false });
      }
      setCsvPreview(rows);
      setCsvErrors(errors);
      setShowImportModal(true);
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const importMutation = useMutation({
    mutationFn: async (data: any[]) => {
      await apiRequest("POST", "/api/colis/bulk", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/colis"] });
      setShowImportModal(false);
      setCsvPreview([]);
      setCsvErrors([]);
      toast({ title: `${csvPreview.length} colis importés avec succès` });
    },
    onError: () => toast({ title: "Erreur lors de l'import", variant: "destructive" }),
  });

  const monthColis = allColis.filter(c => dateMatchesMonth(c.date, selMonth, selYear));
  const livres = monthColis.filter(c => c.etat === "Livré");
  const annulesNonRecup = monthColis.filter(c => c.etat === "Annulé" && !c.recupere);

  const lastEncaissement = allEncaissements.length > 0
    ? allEncaissements.reduce((a, b) => a.id >= b.id ? a : b)
    : null;

  // Un colis livré reste à encaisser tant qu'aucun encaissement ne l'a couvert (même livré en retard).
  const unpaiedLivres = allColis.filter(c => c.etat === "Livré" && c.encaissementId == null);

  const sommeRecupererCumulee = unpaiedLivres.reduce((s, c) => s + c.prix, 0);
  const sommeCeMois = livres.filter(c => c.encaissementId == null).reduce((s, c) => s + c.prix, 0);
  const sommeReport = sommeRecupererCumulee - sommeCeMois;

  const computeMoisLabel = (): string => {
    if (unpaiedLivres.length === 0) return `${getMonthName(selMonth)} ${selYear}`;
    const dates = unpaiedLivres.map(c => c.date).sort();
    const firstDate = dates[0];
    const lastDate = dates[dates.length - 1];
    const firstMonth = parseInt(firstDate.slice(5, 7)) - 1;
    const firstYear = parseInt(firstDate.slice(0, 4));
    const lastMonth = parseInt(lastDate.slice(5, 7)) - 1;
    const lastYear = parseInt(lastDate.slice(0, 4));
    if (firstYear === lastYear && firstMonth === lastMonth) {
      return `${getMonthName(firstMonth)} ${firstYear}`;
    }
    return `${getMonthName(firstMonth)} ${firstYear} – ${getMonthName(lastMonth)} ${lastYear}`;
  };

  const handleEncaisser = () => {
    if (sommeRecupererCumulee <= 0 || encaissementMutation.isPending) return;
    encaissementMutation.mutate({ date: todayStr(), moisLabel: computeMoisLabel() });
  };

  const exportPDF = () => {
    const headers = ["Date", "Désignation", "Prix (DT)", "État", "Récupéré"];
    const rows = filteredAndSorted.map(c => [formatDateFR(c.date), c.designation, fmtDT(c.prix), c.etat, c.etat === "Annulé" ? (c.recupere ? "Oui" : "Non") : "—"]);
    printTable("Suivi des Colis", headers, rows, [], "");
  };

  const exportExcel = () => {
    const headers = ["Date", "Désignation", "Prix (DT)", "État", "Récupéré"];
    const rows = filteredAndSorted.map(c => [formatDateFR(c.date), c.designation, fmtDT(c.prix), c.etat, c.etat === "Annulé" ? (c.recupere ? "Oui" : "Non") : "—"]);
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
          {isAdmin && (
            <>
              <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleCsvFile} />
              <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} data-testid="button-import-csv-colis">
                <Upload className="w-3.5 h-3.5 mr-1" />
                Importer CSV
              </Button>
            </>
          )}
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
              <Input type="number" min="0.001" step="0.001" inputMode="decimal" value={prix} onChange={(e) => setPrix(e.target.value)} placeholder="0" required data-testid="input-colis-prix" />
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
            <Button type="submit" className="bg-primary text-primary-foreground" disabled={addMutation.isPending} data-testid="button-add-colis">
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
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-48">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher..."
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                  className="pl-8 h-8 text-sm"
                  data-testid="input-search-colis"
                />
              </div>
              <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
                <SelectTrigger className="w-[110px] h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  <SelectItem value="En cours">En cours</SelectItem>
                  <SelectItem value="Livré">Livré</SelectItem>
                  <SelectItem value="Annulé">Annulé</SelectItem>
                </SelectContent>
              </Select>
              <Input type="date" value={filterDateFrom} onChange={(e) => { setFilterDateFrom(e.target.value); setPage(1); }} className="w-[130px] h-8 text-xs" aria-label="Date de début" />
              <Input type="date" value={filterDateTo} onChange={(e) => { setFilterDateTo(e.target.value); setPage(1); }} className="w-[130px] h-8 text-xs" aria-label="Date de fin" />
              <div className="flex rounded-md border overflow-hidden" role="group" aria-label="Affichage">
                <Button type="button" size="sm" variant={view === "table" ? "default" : "ghost"} className="rounded-none h-8" aria-pressed={view === "table"} onClick={() => changeView("table")}>
                  <Rows3 className="w-3.5 h-3.5 mr-1" />Tableau
                </Button>
                <Button type="button" size="sm" variant={view === "colonnes" ? "default" : "ghost"} className="rounded-none h-8" aria-pressed={view === "colonnes"} onClick={() => changeView("colonnes")}>
                  <LayoutGrid className="w-3.5 h-3.5 mr-1" />Colonnes
                </Button>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : filteredAndSorted.length === 0 ? (
            <div className="text-center py-8">
              <Package className="w-10 h-10 mx-auto text-muted-foreground/30 mb-2" />
              <p className="text-muted-foreground text-sm">Aucun colis trouvé</p>
              {(searchQuery || filterStatus !== "all" || filterDateFrom || filterDateTo) && (
                <p className="text-xs text-muted-foreground mt-1">Essayez de modifier les filtres</p>
              )}
            </div>
          ) : view === "colonnes" ? (
            <ColisBoard
              colis={filteredAndSorted}
              onEtat={(c, etat) => updateEtatMutation.mutate({ id: c.id, etat, recupere: etat === "Annulé" ? c.recupere : false })}
            />
          ) : (
            <>
              <div className="overflow-x-auto -mx-6">
                <table className="w-full min-w-[700px] text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left px-4 py-2 font-medium cursor-pointer select-none" onClick={() => handleSort("date")}>
                        <span className="flex items-center">Date <SortIcon col="date" /></span>
                      </th>
                      <th className="text-left px-4 py-2 font-medium cursor-pointer select-none" onClick={() => handleSort("designation")}>
                        <span className="flex items-center">Désignation <SortIcon col="designation" /></span>
                      </th>
                      <th className="text-right px-4 py-2 font-medium cursor-pointer select-none" onClick={() => handleSort("prix")}>
                        <span className="flex items-center justify-end">Prix (DT) <SortIcon col="prix" /></span>
                      </th>
                      <th className="text-center px-4 py-2 font-medium cursor-pointer select-none" onClick={() => handleSort("etat")}>
                        <span className="flex items-center justify-center">État <SortIcon col="etat" /></span>
                      </th>
                      <th className="text-center px-4 py-2 font-medium">Récupéré</th>
                      {isAdmin && <th className="text-center px-4 py-2 font-medium">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedColis.map((c) => (
                      <tr key={c.id} className="border-b last:border-b-0">
                        <td className="px-4 py-2.5">{formatDateFR(c.date)}</td>
                        <td className="px-4 py-2.5">{c.designation}</td>
                        <td className="px-4 py-2.5 text-right font-medium tabular-nums whitespace-nowrap">{formatMontant(c.prix)}</td>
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
                              <Button size="icon" variant="ghost" onClick={() => setEditingColis(c)} aria-label={`Modifier ${c.designation}`} data-testid={`button-edit-colis-${c.id}`}>
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" onClick={() => undoDeleteColis(c.id, c)} aria-label={`Supprimer ${c.designation}`} data-testid={`button-delete-colis-${c.id}`}>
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
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-3 pt-3 border-t text-xs text-muted-foreground">
                  <span>{filteredAndSorted.length} colis</span>
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" className="h-10 w-10" aria-label="Page précédente" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </Button>
                    <span className="px-2">Page {page} / {totalPages}</span>
                    <Button size="icon" variant="ghost" className="h-10 w-10" aria-label="Page suivante" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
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
                  {yearOptions().map(y => (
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
              <p className="text-xs text-muted-foreground">Montant ce mois (non encaissé)</p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-400" data-testid="text-somme-recuperer">{formatMontant(sommeCeMois)}</p>
            </div>
            <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
              <p className="text-xs text-muted-foreground">Colis annulés non récupérés</p>
              <p className="text-2xl font-bold text-red-700 dark:text-red-400" data-testid="text-colis-annules">{annulesNonRecup.length} colis</p>
            </div>
          </div>

          <div className="mt-4 p-4 rounded-lg bg-primary/5 border border-primary/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <TrendingUp className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold text-primary">Total à récupérer (cumulé)</span>
              </div>
              <p className="text-3xl font-bold text-primary" data-testid="text-somme-cumule">{formatMontant(sommeRecupererCumulee)}</p>
              {sommeReport > 0 && (
                <p className="text-xs text-muted-foreground mt-1">
                  dont <strong>{formatMontant(sommeReport)}</strong> reporté(s) des mois précédents
                </p>
              )}
              {lastEncaissement && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  Dernier encaissement : {formatDateFR(lastEncaissement.date)} — {formatMontant(lastEncaissement.montant)}
                </p>
              )}
            </div>
            {isAdmin && (
              <Button
                onClick={handleEncaisser}
                disabled={sommeRecupererCumulee <= 0 || encaissementMutation.isPending}
                className="bg-primary text-primary-foreground shrink-0"
                data-testid="button-encaisser"
              >
                <CheckCircle2 className="w-4 h-4 mr-2" />
                {encaissementMutation.isPending ? "Enregistrement…" : "Marquer comme encaissé"}
              </Button>
            )}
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

          {allEncaissements.length > 0 && (
            <div className="mt-4">
              <div className="flex items-center gap-2 mb-2 text-sm font-medium">
                <History className="w-4 h-4 text-muted-foreground" />
                Historique des encaissements
              </div>
              <div className="overflow-x-auto border rounded-lg">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left px-3 py-2 font-medium">Date</th>
                      <th className="text-left px-3 py-2 font-medium">Période</th>
                      <th className="text-center px-3 py-2 font-medium">Nb colis</th>
                      <th className="text-right px-3 py-2 font-medium">Montant</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allEncaissements.map(e => (
                      <tr key={e.id} className="border-b last:border-b-0" data-testid={`row-encaissement-${e.id}`}>
                        <td className="px-3 py-2">{formatDateFR(e.date)}</td>
                        <td className="px-3 py-2 text-muted-foreground">{e.moisLabel}</td>
                        <td className="px-3 py-2 text-center">{e.nbColis}</td>
                        <td className="px-3 py-2 text-right font-medium text-green-700 dark:text-green-400">{formatMontant(e.montant)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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

      <Dialog open={showImportModal} onOpenChange={setShowImportModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Importer des Colis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Format : <code>date,designation,prix,etat</code> (ex : 2026-02-27,Cartouche,85.500,En cours). Le séparateur « ; » d'Excel est accepté.
            </p>
            {csvErrors.length > 0 && (
              <div className="p-2 rounded bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-400 max-h-24 overflow-y-auto">
                {csvErrors.map((err, i) => <div key={i}>{err}</div>)}
              </div>
            )}
            {csvPreview.length > 0 && (
              <div className="overflow-x-auto max-h-48 border rounded">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted">
                    <tr><th className="px-2 py-1 text-left">Date</th><th className="px-2 py-1 text-left">Désignation</th><th className="px-2 py-1 text-right">Prix</th><th className="px-2 py-1 text-center">État</th></tr>
                  </thead>
                  <tbody>
                    {csvPreview.slice(0, 10).map((row, i) => (
                      <tr key={i} className="border-t"><td className="px-2 py-1">{row.date}</td><td className="px-2 py-1">{row.designation}</td><td className="px-2 py-1 text-right tabular-nums whitespace-nowrap">{formatMontant(row.prix)}</td><td className="px-2 py-1 text-center">{row.etat}</td></tr>
                    ))}
                    {csvPreview.length > 10 && <tr><td colSpan={4} className="px-2 py-1 text-center text-muted-foreground">...et {csvPreview.length - 10} autres</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-sm font-medium">{csvPreview.length} colis prêts à importer</p>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => setShowImportModal(false)}>Annuler</Button>
            <Button className="bg-primary text-primary-foreground" onClick={() => importMutation.mutate(csvPreview)} disabled={csvPreview.length === 0 || importMutation.isPending}>
              {importMutation.isPending ? "Importation..." : `Importer ${csvPreview.length} colis`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EditColisForm({ colis, onSave, loading, onClose }: { colis: Colis; onSave: (data: any) => void; loading: boolean; onClose: () => void }) {
  const [date, setDate] = useState(colis.date);
  const [designation, setDesignation] = useState(colis.designation);
  const [prix, setPrix] = useState(toInputDT(colis.prix));
  const [etat, setEtat] = useState(colis.etat);

  return (
    <div className="space-y-3">
      <div className="space-y-1"><Label className="text-xs">Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="space-y-1"><Label className="text-xs">Désignation</Label><Input value={designation} onChange={(e) => setDesignation(e.target.value)} /></div>
      <div className="space-y-1"><Label className="text-xs">Prix (DT)</Label><Input type="number" min="0.001" step="0.001" inputMode="decimal" value={prix} onChange={(e) => setPrix(e.target.value)} /></div>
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
        <Button className="bg-primary text-primary-foreground" onClick={() => onSave({ id: colis.id, date, designation, prix: parseMontant(prix), etat })} disabled={loading}>
          {loading ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </DialogFooter>
    </div>
  );
}

// Vue en colonnes : un colis par carte, l'état se change avec un menu (utilisable au clavier).
function ColisBoard({ colis, onEtat }: { colis: Colis[]; onEtat: (c: Colis, etat: string) => void }) {
  const enCours = colis.filter(c => c.etat === "En cours").sort((a, b) => a.date.localeCompare(b.date));
  const aEncaisser = colis.filter(c => c.etat === "Livré" && c.encaissementId == null);
  const encaisses = colis.filter(c => c.etat === "Livré" && c.encaissementId != null);
  const annules = colis.filter(c => c.etat === "Annulé");
  const columns = [
    { title: "En cours", items: enCours, tone: "border-blue-300 dark:border-blue-800" },
    { title: "Livré, à encaisser", items: aEncaisser, tone: "border-amber-300 dark:border-amber-800" },
    { title: "Encaissé", items: encaisses, tone: "border-green-300 dark:border-green-800", locked: true },
    { title: "Annulé", items: annules, tone: "border-muted" },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      {columns.map(col => (
        <section key={col.title} className={`rounded-lg border-t-4 ${col.tone} bg-muted/30 p-2`} aria-label={col.title}>
          <h4 className="flex justify-between text-sm font-semibold px-1 pb-2">
            <span>{col.title}</span>
            <span className="tabular-nums text-muted-foreground">{col.items.length} · {formatMontant(col.items.reduce((s, c) => s + c.prix, 0))}</span>
          </h4>
          <ul className="space-y-2 max-h-[520px] overflow-y-auto">
            {col.items.slice(0, 50).map(c => {
              const age = joursDepuis(c.date);
              const late = c.etat === "En cours" && age > RETARD_JOURS;
              return (
                <li key={c.id} className={`rounded-md border bg-card p-2 text-sm ${late ? "border-red-400 shadow-[inset_3px_0_0_theme(colors.red.500)]" : ""}`}>
                  <p className="font-medium leading-tight break-words">{c.designation}</p>
                  <p className="flex justify-between gap-2 text-xs text-muted-foreground mt-1">
                    <span>{formatDateFR(c.date)}</span>
                    <span className="font-semibold text-foreground tabular-nums whitespace-nowrap">{formatMontant(c.prix)}</span>
                  </p>
                  {late && (
                    <p className="flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 mt-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />En cours depuis {age} jours
                    </p>
                  )}
                  {!col.locked && (
                    <Select value={c.etat} onValueChange={(v) => onEtat(c, v)}>
                      <SelectTrigger className="h-9 mt-2 text-xs" aria-label={`État de ${c.designation}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="En cours">En cours</SelectItem>
                        <SelectItem value="Livré">Livré</SelectItem>
                        <SelectItem value="Annulé">Annulé</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </li>
              );
            })}
            {col.items.length > 50 && <li className="text-xs text-muted-foreground px-1">+ {col.items.length - 50} autres : utilisez les filtres ou la vue Tableau.</li>}
            {col.items.length === 0 && <li className="text-xs text-muted-foreground px-1 py-4 text-center">Aucun colis</li>}
          </ul>
        </section>
      ))}
    </div>
  );
}
