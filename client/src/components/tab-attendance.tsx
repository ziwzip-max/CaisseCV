import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getMonthName, getCurrentMonthYear } from "@/lib/helpers";
import { UserCheck, Calendar, Check, X, Coffee, FileText, FileSpreadsheet, Star, Pencil, Save, XCircle, TrendingDown } from "lucide-react";
import { exportTableToCSV, printTable } from "@/lib/export";
import type { Attendance } from "@shared/schema";

const JOUR_NOMS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const STATUS_OPTIONS = ["Présent", "Absent", "Congé"];

const FIXED_HOLIDAYS: Record<string, string> = {
  "01-01": "Jour de l'An",
  "03-20": "Fête de l'Indépendance",
  "04-09": "Journée des Martyrs",
  "05-01": "Fête du Travail",
  "07-25": "Fête de la République",
  "08-13": "Fête de la Femme",
  "10-15": "Fête de l'Évacuation",
  "11-07": "Fête Nationale du 7 Novembre",
};

const ISLAMIC_HOLIDAYS: Record<string, string> = {
  "2024-04-10": "Aïd el-Fitr (1er jour)",
  "2024-04-11": "Aïd el-Fitr (2e jour)",
  "2024-06-16": "Aïd el-Adha (1er jour)",
  "2024-06-17": "Aïd el-Adha (2e jour)",
  "2024-07-07": "Ras el-Am el-Hijri",
  "2024-09-16": "Mouled",
  "2025-03-30": "Aïd el-Fitr (1er jour)",
  "2025-03-31": "Aïd el-Fitr (2e jour)",
  "2025-06-06": "Aïd el-Adha (1er jour)",
  "2025-06-07": "Aïd el-Adha (2e jour)",
  "2025-06-27": "Ras el-Am el-Hijri",
  "2025-09-05": "Mouled",
  "2026-03-20": "Aïd el-Fitr (1er jour)",
  "2026-03-21": "Aïd el-Fitr (2e jour)",
  "2026-05-27": "Aïd el-Adha (1er jour)",
  "2026-05-28": "Aïd el-Adha (2e jour)",
  "2026-06-16": "Ras el-Am el-Hijri",
  "2026-08-25": "Mouled",
  "2027-03-09": "Aïd el-Fitr (1er jour)",
  "2027-03-10": "Aïd el-Fitr (2e jour)",
  "2027-05-16": "Aïd el-Adha (1er jour)",
  "2027-05-17": "Aïd el-Adha (2e jour)",
  "2027-06-06": "Ras el-Am el-Hijri",
  "2027-08-15": "Mouled",
  "2028-02-27": "Aïd el-Fitr (1er jour)",
  "2028-02-28": "Aïd el-Fitr (2e jour)",
  "2028-05-05": "Aïd el-Adha (1er jour)",
  "2028-05-06": "Aïd el-Adha (2e jour)",
  "2028-05-25": "Ras el-Am el-Hijri",
  "2028-08-03": "Mouled",
  "2029-02-14": "Aïd el-Fitr (1er jour)",
  "2029-02-15": "Aïd el-Fitr (2e jour)",
  "2029-04-24": "Aïd el-Adha (1er jour)",
  "2029-04-25": "Aïd el-Adha (2e jour)",
  "2029-05-14": "Ras el-Am el-Hijri",
  "2029-07-24": "Mouled",
  "2030-02-04": "Aïd el-Fitr (1er jour)",
  "2030-02-05": "Aïd el-Fitr (2e jour)",
  "2030-04-13": "Aïd el-Adha (1er jour)",
  "2030-04-14": "Aïd el-Adha (2e jour)",
  "2030-05-03": "Ras el-Am el-Hijri",
  "2030-07-12": "Mouled",
};

function getHolidayName(dateStr: string): string | null {
  const islamic = ISLAMIC_HOLIDAYS[dateStr];
  const mmdd = dateStr.slice(5);
  const fixed = FIXED_HOLIDAYS[mmdd];
  if (islamic && fixed) return `${fixed} · ${islamic}`;
  if (islamic) return islamic;
  if (fixed) return fixed;
  return null;
}

function getStatusIcon(status: string) {
  switch (status) {
    case "Présent":
      return <Check className="w-4 h-4 text-green-600 dark:text-green-400" />;
    case "Absent":
      return <X className="w-4 h-4 text-red-600 dark:text-red-400" />;
    case "Congé":
      return <Coffee className="w-4 h-4 text-orange-500 dark:text-orange-400" />;
    default:
      return <Check className="w-4 h-4 text-green-600 dark:text-green-400" />;
  }
}

function getStatusBg(status: string) {
  switch (status) {
    case "Présent":
      return "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800";
    case "Absent":
      return "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800";
    case "Congé":
      return "bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800";
    default:
      return "";
  }
}

export function TabAttendance() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const { month: curMonth, year: curYear } = getCurrentMonthYear();
  const [selMonth, setSelMonth] = useState(curMonth);
  const [selYear, setSelYear] = useState(curYear);
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [noteValue, setNoteValue] = useState("");

  const { data: allAttendance = [], isLoading } = useQuery<Attendance[]>({
    queryKey: ["/api/attendance"],
  });

  const updateMutation = useMutation({
    mutationFn: async (data: { date: string; employe: string; status: string; note: string | null }) => {
      await apiRequest("POST", "/api/attendance", data);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance"] });
      toast({ title: "✅ Présence mise à jour", description: `Statut changé en « ${variables.status} ».` });
    },
    onError: (error: Error) => toast({ title: "Erreur de mise à jour", description: error.message || "Impossible de modifier le statut de présence. Veuillez réessayer.", variant: "destructive" }),
  });

  const noteMutation = useMutation({
    mutationFn: async (data: { date: string; employe: string; status: string; note: string | null }) => {
      await apiRequest("POST", "/api/attendance", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance"] });
      setEditingNote(null);
      toast({ title: "✅ Note enregistrée", description: "La note a été mise à jour." });
    },
    onError: (error: Error) => toast({ title: "Erreur", description: error.message || "Impossible d'enregistrer la note.", variant: "destructive" }),
  });

  const handleCycleStatus = (dateStr: string, currentStatus: string, currentNote: string | null) => {
    if (!isAdmin) return;
    const idx = STATUS_OPTIONS.indexOf(currentStatus);
    const nextStatus = STATUS_OPTIONS[(idx + 1) % STATUS_OPTIONS.length];
    updateMutation.mutate({ date: dateStr, employe: "abdessalem", status: nextStatus, note: currentNote });
  };

  const handleStartEditNote = (dateStr: string, currentNote: string | null) => {
    if (!isAdmin) return;
    setEditingNote(dateStr);
    setNoteValue(currentNote || "");
  };

  const handleSaveNote = (dateStr: string, currentStatus: string) => {
    noteMutation.mutate({
      date: dateStr,
      employe: "abdessalem",
      status: currentStatus,
      note: noteValue.trim() || null,
    });
  };

  const handleCancelNote = () => {
    setEditingNote(null);
    setNoteValue("");
  };

  const monthAttendance = allAttendance.filter(a =>
    a.employe === "abdessalem" &&
    a.date.startsWith(`${selYear}-${String(selMonth + 1).padStart(2, "0")}`)
  );

  const yearAttendance = allAttendance.filter(a =>
    a.employe === "abdessalem" &&
    a.date.startsWith(`${selYear}-`)
  );

  const daysInMonth = new Date(selYear, selMonth + 1, 0).getDate();
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const isCurrentMonth = selMonth === curMonth && selYear === curYear;

  const presentDays = monthAttendance.filter(a => a.status === "Présent").length;
  const absentDays = monthAttendance.filter(a => a.status === "Absent").length;
  const congeDays = monthAttendance.filter(a => a.status === "Congé").length;
  const sundaysInMonth = daysArray.filter(day => new Date(selYear, selMonth, day).getDay() === 0).length;
  const workingDays = daysInMonth - sundaysInMonth;

  const yearAbsentDays = yearAttendance.filter(a => a.status === "Absent").length;
  const yearCongeDays = yearAttendance.filter(a => a.status === "Congé").length;
  const yearNonWorkedDays = yearAbsentDays + yearCongeDays;

  const exportPDF = () => {
    const headers = ["Jour", "Date", "Statut", "Note"];
    const rows = daysArray.map(day => {
      const d = new Date(selYear, selMonth, day);
      const dateStr = `${selYear}-${String(selMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const record = monthAttendance.find(a => a.date === dateStr);
      const isSunday = d.getDay() === 0;
      const holiday = getHolidayName(dateStr);
      const noteContent = record?.note || holiday || "";
      return [
        JOUR_NOMS[d.getDay()],
        `${day}/${selMonth + 1}/${selYear}`,
        isSunday ? "Dimanche" : (record?.status || "—"),
        noteContent,
      ];
    });
    const summary = [
      ["Présent", String(presentDays), "Absent", String(absentDays)],
      ["Congé", String(congeDays), "Jours ouvrables", String(workingDays)],
    ];
    printTable(`Présences Abdessalem — ${getMonthName(selMonth)} ${selYear}`, headers, rows, summary, "");
  };

  const exportExcel = () => {
    const headers = ["Jour", "Date", "Statut", "Note"];
    const rows = daysArray.map(day => {
      const d = new Date(selYear, selMonth, day);
      const dateStr = `${selYear}-${String(selMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const record = monthAttendance.find(a => a.date === dateStr);
      const isSunday = d.getDay() === 0;
      const holiday = getHolidayName(dateStr);
      const noteContent = record?.note || holiday || "";
      return [
        JOUR_NOMS[d.getDay()],
        `${day}/${selMonth + 1}/${selYear}`,
        isSunday ? "Dimanche" : (record?.status || "—"),
        noteContent,
      ];
    });
    const summary = [
      ["Présent", String(presentDays), "Absent", String(absentDays)],
      ["Congé", String(congeDays), "Jours ouvrables", String(workingDays)],
    ];
    exportTableToCSV(`Présences Abdessalem — ${getMonthName(selMonth)} ${selYear}`, headers, rows, summary, `presences_abdessalem_${selYear}_${selMonth + 1}.csv`);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <UserCheck className="w-5 h-5" />
          Suivi des Présences — Abdessalem
        </h2>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={exportPDF} data-testid="button-export-pdf-attendance">
            <FileText className="w-3.5 h-3.5 mr-1" />
            PDF
          </Button>
          <Button size="sm" variant="outline" onClick={exportExcel} data-testid="button-export-excel-attendance">
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
            Excel
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800" data-testid="card-present-count">
          <p className="text-xs text-muted-foreground flex items-center gap-1"><Check className="w-3 h-3 text-green-500" /> Présent</p>
          <p className="text-xl font-bold text-green-700 dark:text-green-400">{presentDays} j</p>
        </div>
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800" data-testid="card-absent-count">
          <p className="text-xs text-muted-foreground flex items-center gap-1"><X className="w-3 h-3 text-red-500" /> Absent</p>
          <p className="text-xl font-bold text-red-700 dark:text-red-400">{absentDays} j</p>
        </div>
        <div className="p-3 rounded-lg bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800" data-testid="card-conge-count">
          <p className="text-xs text-muted-foreground flex items-center gap-1"><Coffee className="w-3 h-3 text-orange-500" /> Congé</p>
          <p className="text-xl font-bold text-orange-700 dark:text-orange-400">{congeDays} j</p>
        </div>
        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20" data-testid="card-working-days">
          <p className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3 text-primary" /> Jours ouvrables</p>
          <p className="text-xl font-bold text-primary">{workingDays} j</p>
        </div>
      </div>

      <div className="p-4 rounded-lg bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800" data-testid="card-year-non-worked">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <p className="text-sm font-medium text-purple-800 dark:text-purple-300 flex items-center gap-2">
            <TrendingDown className="w-4 h-4" />
            Jours non travaillés — Année {selYear}
          </p>
          <div className="flex items-center gap-4 text-xs text-purple-700 dark:text-purple-400">
            <span>Absent : <strong>{yearAbsentDays}</strong></span>
            <span>Congé : <strong>{yearCongeDays}</strong></span>
          </div>
        </div>
        <p className="text-3xl font-bold text-purple-700 dark:text-purple-400 mt-1">
          {yearNonWorkedDays} <span className="text-base font-normal">jour{yearNonWorkedDays !== 1 ? "s" : ""}</span>
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Calendrier — {getMonthName(selMonth)} {selYear}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Select value={String(selMonth)} onValueChange={(v) => setSelMonth(parseInt(v))}>
                <SelectTrigger className="w-[130px] h-8 text-xs" data-testid="select-attendance-month">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {getMonthName(i)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={String(selYear)} onValueChange={(v) => setSelYear(parseInt(v))}>
                <SelectTrigger className="w-[90px] h-8 text-xs" data-testid="select-attendance-year">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map(y => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-2">
            {isAdmin && (
              <p className="text-xs text-muted-foreground">
                Cliquez sur un statut pour le modifier (Présent → Absent → Congé) · <Pencil className="inline w-3 h-3 mb-0.5" /> pour éditer la note
              </p>
            )}
            <div className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span>Jour férié tunisien</span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-3 py-2 font-medium w-12">Jour</th>
                    <th className="text-left px-3 py-2 font-medium w-40">Date</th>
                    <th className="text-center px-3 py-2 font-medium">Statut</th>
                    <th className="text-left px-3 py-2 font-medium">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {daysArray.map(day => {
                    const d = new Date(selYear, selMonth, day);
                    const dayOfWeek = d.getDay();
                    const isSunday = dayOfWeek === 0;
                    const dateStr = `${selYear}-${String(selMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                    const record = monthAttendance.find(a => a.date === dateStr);
                    const isToday = dateStr === todayStr;
                    const isFuture = isCurrentMonth && day > today.getDate();
                    const status = record?.status;
                    const holidayName = getHolidayName(dateStr);
                    const isHoliday = holidayName !== null;
                    const isEditingThisNote = editingNote === dateStr;
                    const canEditNote = isAdmin && !isSunday && !isFuture && !!status;

                    const rowClass = [
                      "border-b last:border-b-0 transition-colors",
                      isSunday
                        ? "bg-muted/50 text-muted-foreground"
                        : isHoliday && isToday
                        ? "bg-amber-100 dark:bg-amber-900/30 ring-1 ring-inset ring-primary/30"
                        : isHoliday
                        ? "bg-amber-50 dark:bg-amber-950/20"
                        : isToday
                        ? "bg-primary/5"
                        : "",
                    ].join(" ");

                    return (
                      <tr
                        key={day}
                        className={rowClass}
                        data-testid={`row-day-${day}`}
                      >
                        <td className="px-3 py-2 font-medium">
                          <span className={isSunday ? "text-muted-foreground" : isHoliday ? "text-amber-700 dark:text-amber-400" : ""}>
                            {JOUR_NOMS[dayOfWeek]}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col">
                            <span className={`${isToday ? "font-bold text-primary" : isHoliday && !isSunday ? "font-semibold text-amber-800 dark:text-amber-300" : ""}`}>
                              {day}
                              {isHoliday && (
                                <Star className="inline-block w-3 h-3 ml-1 fill-amber-400 text-amber-400 align-middle" />
                              )}
                            </span>
                            {isHoliday && (
                              <span className="text-[10px] italic text-amber-700 dark:text-amber-400 leading-tight mt-0.5">
                                {holidayName}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-center">
                          {isSunday ? (
                            <span className="text-xs text-muted-foreground italic">Dimanche</span>
                          ) : isFuture || !status ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <button
                              onClick={() => isAdmin && handleCycleStatus(dateStr, status, record?.note ?? null)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${
                                isAdmin ? "cursor-pointer hover:shadow-sm active:scale-95" : "cursor-default"
                              } ${getStatusBg(status)}`}
                              disabled={!isAdmin}
                              data-testid={`button-status-${day}`}
                            >
                              {getStatusIcon(status)}
                              {status}
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {isEditingThisNote ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={noteValue}
                                onChange={e => setNoteValue(e.target.value)}
                                onKeyDown={e => {
                                  if (e.key === "Enter") handleSaveNote(dateStr, status || "Présent");
                                  if (e.key === "Escape") handleCancelNote();
                                }}
                                autoFocus
                                className="flex-1 min-w-0 text-xs border border-input rounded px-2 py-1 bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                                placeholder="Ajouter une note…"
                                data-testid={`input-note-${day}`}
                              />
                              <button
                                onClick={() => handleSaveNote(dateStr, status || "Présent")}
                                disabled={noteMutation.isPending}
                                className="text-green-600 hover:text-green-700 disabled:opacity-50 flex-shrink-0"
                                title="Enregistrer"
                                data-testid={`button-save-note-${day}`}
                              >
                                <Save className="w-4 h-4" />
                              </button>
                              <button
                                onClick={handleCancelNote}
                                className="text-muted-foreground hover:text-foreground flex-shrink-0"
                                title="Annuler"
                                data-testid={`button-cancel-note-${day}`}
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div
                              className={`flex items-center gap-1.5 group min-h-[24px] ${canEditNote ? "cursor-pointer" : ""}`}
                              onClick={() => canEditNote && handleStartEditNote(dateStr, record?.note ?? null)}
                              data-testid={`cell-note-${day}`}
                            >
                              <span className="text-xs text-muted-foreground flex-1">
                                {record?.note || <span className="opacity-40 italic">{canEditNote ? "Cliquer pour ajouter…" : ""}</span>}
                              </span>
                              {canEditNote && (
                                <Pencil className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0" />
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
