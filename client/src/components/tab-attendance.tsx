import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getMonthName, getCurrentMonthYear } from "@/lib/helpers";
import { UserCheck, Calendar, Check, X, Coffee, FileText, FileSpreadsheet } from "lucide-react";
import { exportTableToCSV, printTable } from "@/lib/export";
import type { Attendance } from "@shared/schema";

const JOUR_NOMS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const STATUS_OPTIONS = ["Présent", "Absent", "Congé"];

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

  const handleCycleStatus = (dateStr: string, currentStatus: string) => {
    if (!isAdmin) return;
    const idx = STATUS_OPTIONS.indexOf(currentStatus);
    const nextStatus = STATUS_OPTIONS[(idx + 1) % STATUS_OPTIONS.length];
    updateMutation.mutate({ date: dateStr, employe: "abdessalem", status: nextStatus, note: null });
  };

  const monthAttendance = allAttendance.filter(a =>
    a.employe === "abdessalem" &&
    a.date.startsWith(`${selYear}-${String(selMonth + 1).padStart(2, "0")}`)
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

  const exportPDF = () => {
    const headers = ["Jour", "Date", "Statut", "Note"];
    const rows = daysArray.map(day => {
      const d = new Date(selYear, selMonth, day);
      const dateStr = `${selYear}-${String(selMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const record = monthAttendance.find(a => a.date === dateStr);
      const isSunday = d.getDay() === 0;
      return [
        JOUR_NOMS[d.getDay()],
        `${day}/${selMonth + 1}/${selYear}`,
        isSunday ? "Dimanche" : (record?.status || "—"),
        record?.note || "",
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
      return [
        JOUR_NOMS[d.getDay()],
        `${day}/${selMonth + 1}/${selYear}`,
        isSunday ? "Dimanche" : (record?.status || "—"),
        record?.note || "",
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
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800" data-testid="card-working-days">
          <p className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3 text-amber-500" /> Jours ouvrables</p>
          <p className="text-xl font-bold text-amber-700 dark:text-amber-400">{workingDays} j</p>
        </div>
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
                  {[2025, 2026, 2027, 2028, 2029, 2030].map(y => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {isAdmin && (
            <p className="text-xs text-muted-foreground mt-1">
              Cliquez sur un statut pour le modifier (Présent → Absent → Congé)
            </p>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-3 py-2 font-medium w-12">Jour</th>
                    <th className="text-left px-3 py-2 font-medium w-16">Date</th>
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

                    return (
                      <tr
                        key={day}
                        className={`border-b last:border-b-0 transition-colors ${
                          isSunday ? "bg-gray-100 dark:bg-gray-800/50 text-muted-foreground" :
                          isToday ? "bg-amber-50/50 dark:bg-amber-950/10" : ""
                        }`}
                        data-testid={`row-day-${day}`}
                      >
                        <td className="px-3 py-2 font-medium">
                          <span className={isSunday ? "text-muted-foreground" : ""}>
                            {JOUR_NOMS[dayOfWeek]}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span className={`${isToday ? "font-bold text-amber-600 dark:text-amber-400" : ""}`}>
                            {day}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          {isSunday ? (
                            <span className="text-xs text-muted-foreground italic">Dimanche</span>
                          ) : isFuture || !status ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <button
                              onClick={() => isAdmin && handleCycleStatus(dateStr, status)}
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
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {record?.note || ""}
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
