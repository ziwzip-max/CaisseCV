# Présences (Attendance) Component - Export Prompt

This document contains a complete, self-contained prompt for integrating the Présences (Attendance) tracking component into another project.

---

## Overview

The Présences component is a full-featured **employee attendance/presence management system** built with React, TypeScript, and TanStack Query. It provides:

- **Monthly calendar view** with presence tracking
- **Three attendance statuses**: Present (Présent), Absent, Leave (Congé)
- **Admin-only status editing** via click-to-cycle interface
- **Real-time statistics**: Days present, absent, on leave, working days
- **Export functionality**: PDF and Excel reports with summaries
- **Responsive design**: Desktop and mobile support with dark mode

---

## Integration Prompt

### How to Use This Prompt

Copy this entire section and provide it to your AI assistant or development team to integrate the Présences component into your project.

---

## PROMPT START

### Implement Attendance/Presence Tracking Component (Présences)

I need to integrate a comprehensive **employee attendance tracking feature** into my application. Please implement the following:

#### Requirements

1. **Create a complete attendance management system** with these features:
   - Monthly calendar view with presence status for each day
   - Three status options: "Présent", "Absent", "Congé" (Present, Absent, Leave)
   - Admin-only click-to-cycle status changes (Présent → Absent → Congé → Présent)
   - Real-time statistics showing: days present, days absent, days on leave, working days
   - Export to PDF and Excel with summaries
   - Month/year selector for historical data viewing
   - Support for Sundays (non-working days) display
   - Dark mode support

2. **Database Schema**:
   - Table: `attendance`
   - Fields:
     - `id`: Auto-increment primary key
     - `date`: Text (YYYY-MM-DD format)
     - `employe`: Text (Employee identifier)
     - `present`: Boolean (deprecated but keep for compatibility)
     - `status`: Text (Présent, Absent, or Congé)
     - `note`: Text (Optional notes)
   - Indexes: On `date`, `employe`, and combination

3. **API Endpoints Required**:
   - `GET /api/attendance` - Fetch all attendance records
   - `POST /api/attendance` - Create/update attendance record
     - Body: `{ date: string, employe: string, status: string, note?: string }`

4. **Frontend Component Features**:
   - Uses React hooks: `useState`, `useQuery`, `useMutation`
   - TanStack Query v5 for data fetching and caching
   - Shadcn UI components (Card, Button, Select)
   - Responsive table layout with horizontal scroll on mobile
   - Loading spinner while fetching data
   - Toast notifications for success/error feedback
   - Month/year selector with dropdown menus

5. **Styling Requirements**:
   - Tailwind CSS utility classes
   - Color-coded status badges:
     - Présent: Green (`bg-green-50 dark:bg-green-950/20`)
     - Absent: Red (`bg-red-50 dark:bg-red-950/20`)
     - Congé: Orange (`bg-orange-50 dark:bg-orange-950/20`)
   - Icons from `lucide-react`: UserCheck, Calendar, Check, X, Coffee, FileText, FileSpreadsheet
   - Dark mode support with `dark:` variants
   - Smooth animations and transitions

6. **Helper Functions to Implement**:
   ```typescript
   // Month name display (French)
   getMonthName(month: number): string
   
   // Current month and year
   getCurrentMonthYear(): { month: number; year: number }
   
   // Export utilities
   exportTableToCSV(title, headers, rows, summary, filename)
   printTable(title, headers, rows, summary, notes)
   ```

7. **Authentication & Authorization**:
   - Check `isAdmin` status (from auth context)
   - Only admins can modify attendance records
   - Display conditional UI based on admin status
   - Show info text: "Click on status to modify (Présent → Absent → Congé)"

8. **Special Features**:
   - Sundays are highlighted as non-working days
   - Current day is highlighted in the calendar
   - Future dates in current month show as empty (no status yet)
   - Statistics exclude future dates
   - PDF/Excel exports include month name and year
   - CSV filename format: `presences_abdessalem_YYYY_MM.csv`

9. **Data Attributes** (for testing):
   - Add `data-testid` to:
     - Export buttons: `button-export-pdf-attendance`, `button-export-excel-attendance`
     - Statistics cards: `card-present-count`, `card-absent-count`, `card-conge-count`, `card-working-days`
     - Month selector: `select-attendance-month`
     - Year selector: `select-attendance-year`
     - Status buttons: `button-status-${day}`
     - Table rows: `row-day-${day}`

#### Technical Stack

- **Frontend Framework**: React 18+ with TypeScript
- **Data Fetching**: TanStack Query v5
- **UI Components**: Shadcn UI (Card, Button, Select)
- **Icons**: lucide-react
- **Styling**: Tailwind CSS
- **Forms**: React Hook Form (if needed for future updates)
- **Export**: Custom PDF and CSV export functions

#### File Structure

```
src/
├── components/
│   └── tab-attendance.tsx (Main component)
├── lib/
│   ├── helpers.ts (Month name, date utilities)
│   ├── export.ts (PDF/CSV export functions)
│   └── queryClient.ts (TanStack Query setup)
├── hooks/
│   └── use-toast.ts (Toast notifications)
└── shared/
    └── schema.ts (TypeScript types)
```

#### Component Props

The main component doesn't require props - it's self-contained and manages all state internally:

```typescript
export function TabAttendance() {
  // Uses hooks for auth, data fetching, mutations, and notifications
}
```

#### Expected Behavior

1. **Initial Load**:
   - Fetches all attendance records from `/api/attendance`
   - Sets default month/year to current month/year
   - Displays loading spinner during fetch

2. **Status Update** (Admin only):
   - Click on any status badge to cycle: Présent → Absent → Congé → Présent
   - Sends `POST /api/attendance` request
   - Updates cache via TanStack Query
   - Shows success toast: "✅ Présence mise à jour - Statut changé en « [NEW_STATUS] »."
   - Shows error toast if update fails

3. **Month/Year Navigation**:
   - Change month/year dropdowns
   - Component filters existing records and recalculates statistics
   - Calendar renders days for selected month

4. **Export** (Admin features):
   - PDF export: Uses printTable() function, exports with format `Présences Abdessalem — [Month] [Year]`
   - Excel export: Uses exportTableToCSV() function, includes filename with date

#### Example API Response

```json
[
  {
    "id": 1,
    "date": "2026-03-01",
    "employe": "abdessalem",
    "present": true,
    "status": "Présent",
    "note": null
  },
  {
    "id": 2,
    "date": "2026-03-02",
    "employe": "abdessalem",
    "present": false,
    "status": "Absent",
    "note": "Congé maladie"
  }
]
```

#### Key Implementation Details

1. **Calendar Logic**:
   ```typescript
   - Calculate days in month: new Date(year, month + 1, 0).getDate()
   - Find Sundays: new Date(year, month, day).getDay() === 0
   - Calculate working days: daysInMonth - sundaysInMonth
   ```

2. **Status Cycling**:
   ```typescript
   const STATUS_OPTIONS = ["Présent", "Absent", "Congé"];
   const nextStatus = STATUS_OPTIONS[(currentIndex + 1) % STATUS_OPTIONS.length];
   ```

3. **Filtering Records**:
   ```typescript
   - Filter by employee name: a.employe === "abdessalem"
   - Filter by month: a.date.startsWith(`${year}-${month}`)
   ```

4. **Statistics Calculation**:
   - Count records with each status
   - Sundays don't count toward working days
   - Statistics show only records with status set (not null)

#### Accessibility

- Use semantic HTML (table, th, td elements)
- Include aria labels on interactive buttons
- Ensure contrast ratios meet WCAG standards
- Support keyboard navigation
- Include focus states on interactive elements

#### Performance Considerations

- Use TanStack Query caching to minimize API calls
- Memoize computed values (filtered records, statistics)
- Lazy load data on component mount
- Use `invalidateQueries` only after mutations succeed

#### Error Handling

- Display toast notification for API errors
- Log errors to console for debugging
- Show user-friendly error messages in French
- Gracefully handle network failures
- Retry failed mutations (TanStack Query default behavior)

#### Internationalization (I18N)

All user-visible text should be in French:
- Status names: "Présent", "Absent", "Congé"
- Labels: "Suivi des Présences", "Calendrier", "Jours ouvrables"
- Messages: "Cliquez sur un statut pour le modifier"
- Weekday names: ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"]

#### Testing

Include `data-testid` attributes on:
- All interactive elements (buttons, selects)
- Key data displays (count cards)
- Table cells and rows

This enables easy testing with Playwright, Cypress, or similar tools.

---

## PROMPT END

---

## Complete Source Code

Below is the complete, production-ready source code for the Présences component.

### 1. Component: `tab-attendance.tsx`

```typescript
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
        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20" data-testid="card-working-days">
          <p className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3 text-primary" /> Jours ouvrables</p>
          <p className="text-xl font-bold text-primary">{workingDays} j</p>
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
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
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
                          isSunday ? "bg-muted/50 text-muted-foreground" :
                          isToday ? "bg-primary/5" : ""
                        }`}
                        data-testid={`row-day-${day}`}
                      >
                        <td className="px-3 py-2 font-medium">
                          <span className={isSunday ? "text-muted-foreground" : ""}>
                            {JOUR_NOMS[dayOfWeek]}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span className={`${isToday ? "font-bold text-primary" : ""}`}>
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
```

### 2. Database Schema: `shared/schema.ts` (Attendance section)

```typescript
import { pgTable, text, serial, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const attendance = pgTable("attendance", {
  id: serial("id").primaryKey(),
  date: text("date").notNull(),
  employe: text("employe").notNull(),
  present: boolean("present").notNull().default(true),
  status: text("status").notNull().default("Présent"),
  note: text("note"),
});

export const insertAttendanceSchema = createInsertSchema(attendance).omit({ id: true });
export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;
export type Attendance = typeof attendance.$inferSelect;
```

### 3. API Routes: `server/routes.ts` (Attendance section)

```typescript
// In your routes registration function:

// Get all attendance records
app.get("/api/attendance", async (req, res) => {
  const records = await storage.getAttendance();
  res.json(records);
});

// Create/update attendance record
app.post("/api/attendance", async (req, res) => {
  const { date, employe, status, note } = req.body;
  
  // Validate input
  const insertSchema = insertAttendanceSchema.parse({
    date,
    employe,
    status,
    note: note || null,
    present: status === "Présent",
  });
  
  const result = await storage.upsertAttendance(insertSchema);
  res.json(result);
});
```

### 4. Storage Interface: `server/storage.ts` (Attendance methods)

```typescript
// Add to IStorage interface:
interface IStorage {
  // ... other methods ...
  
  getAttendance(): Promise<Attendance[]>;
  upsertAttendance(data: InsertAttendance): Promise<Attendance>;
}

// Add implementations:
async getAttendance(): Promise<Attendance[]> {
  return db.select().from(attendance).all();
}

async upsertAttendance(data: InsertAttendance): Promise<Attendance> {
  const existing = await db
    .select()
    .from(attendance)
    .where(and(
      eq(attendance.date, data.date),
      eq(attendance.employe, data.employe)
    ))
    .limit(1);

  if (existing.length > 0) {
    return db
      .update(attendance)
      .set(data)
      .where(and(
        eq(attendance.date, data.date),
        eq(attendance.employe, data.employe)
      ))
      .returning()
      .get();
  } else {
    return db.insert(attendance).values(data).returning().get();
  }
}
```

### 5. Helper Functions: `client/src/lib/helpers.ts` (Already exists in project)

```typescript
export function getMonthName(month: number): string {
  const names = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
  ];
  return names[month] || "";
}

export function getCurrentMonthYear(): { month: number; year: number } {
  const d = new Date();
  return { month: d.getMonth(), year: d.getFullYear() };
}
```

### 6. Export Functions: `client/src/lib/export.ts`

```typescript
// CSV Export
export function exportTableToCSV(
  title: string,
  headers: string[],
  rows: (string | number)[][],
  summary: (string | number)[][],
  filename: string
) {
  let csv = title + "\n\n";
  csv += headers.join(",") + "\n";
  
  rows.forEach(row => {
    csv += row.map(cell => `"${cell}"`).join(",") + "\n";
  });
  
  csv += "\n";
  summary.forEach(row => {
    csv += row.map(cell => `"${cell}"`).join(",") + "\n";
  });

  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// PDF Print
export function printTable(
  title: string,
  headers: string[],
  rows: (string | number)[][],
  summary: (string | number)[][],
  notes: string
) {
  const html = `
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        h1 { text-align: center; margin-bottom: 20px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; }
        .summary { margin-top: 20px; }
      </style>
    </head>
    <body>
      <h1>${title}</h1>
      <table>
        <thead>
          <tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join("")}</tr>`).join("")}
        </tbody>
      </table>
      <div class="summary">
        <h3>Résumé</h3>
        <table>
          ${summary.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join("")}</tr>`).join("")}
        </table>
      </div>
      ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ""}
    </body>
    </html>
  `;

  const printWindow = window.open("", "", "height=600,width=800");
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  }
}
```

---

## Integration Checklist

- [ ] Database schema: Add `attendance` table via Drizzle migration
- [ ] Backend routes: Implement GET and POST endpoints for `/api/attendance`
- [ ] Storage methods: Add `getAttendance()` and `upsertAttendance()` to storage interface
- [ ] Frontend component: Copy `TabAttendance` to `client/src/components/tab-attendance.tsx`
- [ ] Helper functions: Ensure `getMonthName()` and `getCurrentMonthYear()` exist in helpers
- [ ] Export functions: Create or copy `exportTableToCSV()` and `printTable()` to export library
- [ ] Types: Verify `Attendance` and `InsertAttendance` types are defined in schema
- [ ] Dashboard registration: Import and register `TabAttendance` in main dashboard page
- [ ] Test data: Seed some attendance records for testing
- [ ] Styling: Verify Tailwind CSS dark mode configuration is in place
- [ ] Icons: Confirm all lucide-react icons are installed
- [ ] Dependencies: Ensure `@tanstack/react-query` v5 is installed

---

## Notes for Adaptation

1. **Employee Name**: The component is hardcoded to "abdessalem". Make it dynamic:
   ```typescript
   // Pass employee name as prop or get from auth context
   const employeeName = useAuth().username || "abdessalem";
   ```

2. **Date Format**: Uses YYYY-MM-DD format. Adjust if needed:
   ```typescript
   const dateStr = `${selYear}-${String(selMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
   ```

3. **Status Values**: Can extend beyond three statuses:
   ```typescript
   const STATUS_OPTIONS = ["Présent", "Absent", "Congé", "Télétravail"];
   ```

4. **Year Range**: Adjust year selector range:
   ```typescript
   {[2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031].map(y => ...)}
   ```

5. **Styling Colors**: Customize color scheme using your project's color palette

---

## Support

For questions about implementation, refer to the original component source code or reach out to your development team.

**Last Updated**: March 27, 2026
**Component Version**: 1.0.0
**Framework**: React 18 + TypeScript
