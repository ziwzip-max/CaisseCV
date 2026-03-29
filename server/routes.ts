import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import pg from "pg";
import rateLimit from "express-rate-limit";
import { WebSocketServer, WebSocket } from "ws";
import { z } from "zod";
import { storage } from "./storage";
import { seedDatabase } from "./seed";
import {
  insertTransactionSchema,
  insertColisSchema,
  insertFactureSchema,
  insertSalaireSchema,
} from "@shared/schema";

const PgStore = connectPgSimple(session);

declare module "express-session" {
  interface SessionData {
    userId: number;
  }
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Non authentifié" });
  }
  next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Non authentifié" });
  }
  const user = await storage.getUser(req.session.userId);
  if (!user || user.role !== "administrateur") {
    return res.status(403).json({ message: "Accès refusé : droits insuffisants." });
  }
  next();
}

function validate(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.flatten();
      return res.status(400).json({ message: "Données invalides", errors: errors.fieldErrors });
    }
    req.body = result.data;
    next();
  };
}

function getUserAgent(req: Request): string {
  const ua = req.headers["user-agent"];
  return Array.isArray(ua) ? ua[0] ?? "" : ua ?? "";
}

let wss: WebSocketServer;

function broadcast(type: string, payload?: any) {
  if (!wss) return;
  const message = JSON.stringify({ type, payload });
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
  if (type.startsWith("transaction:") || type.startsWith("colis:") || type.startsWith("facture:") || type.startsWith("salaire:") || type === "backup:restored") {
    invalidateStatsCache();
  }
}

const statsCache = new Map<string, { data: any; expiresAt: number }>();

function invalidateStatsCache() {
  statsCache.clear();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret) {
    throw new Error("SESSION_SECRET environment variable is required but not set. Set it in Replit Secrets.");
  }

  const sessionPool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

  app.use(
    session({
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: new PgStore({
        pool: sessionPool,
        createTableIfMissing: true,
      }),
      cookie: {
        maxAge: 7 * 24 * 60 * 60 * 1000,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      },
    })
  );

  wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  const loginLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5,
    message: { message: "Trop de tentatives de connexion, réessayez dans une minute." },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 200,
    message: { message: "Trop de requêtes, réessayez dans un instant." },
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use("/api/", apiLimiter);

  await seedDatabase();

  app.get("/api/health", async (_req, res) => {
    try {
      await sessionPool.query("SELECT 1");
      res.json({ status: "ok", db: true, uptime: process.uptime() });
    } catch {
      res.status(503).json({ status: "error", db: false, uptime: process.uptime() });
    }
  });

  app.get("/api/audit-log", requireAdmin, async (_req, res) => {
    const entries = await storage.getAuditLog(100);
    res.json(entries);
  });

  app.post("/api/auth/login", loginLimiter, async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: "Nom d'utilisateur et mot de passe requis" });
    }
    const user = await storage.getUserByUsername(username);
    if (!user) {
      return res.status(401).json({ message: "Identifiants incorrects" });
    }
    const valid = await storage.verifyPassword(user.password, password);
    if (!valid) {
      return res.status(401).json({ message: "Identifiants incorrects" });
    }
    req.session.userId = user.id;
    res.json({ id: user.id, username: user.username, role: user.role, password: "" });
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ message: "Non authentifié" });
    const user = await storage.getUser(req.session.userId);
    if (!user) return res.status(401).json({ message: "Non authentifié" });
    res.json({ id: user.id, username: user.username, role: user.role, password: "" });
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(() => {});
    res.json({ ok: true });
  });

  app.put("/api/auth/password", requireAdmin, async (req, res) => {
    const schema = z.object({ username: z.string().min(1), password: z.string().min(3) });
    const result = schema.safeParse(req.body);
    if (!result.success) return res.status(400).json({ message: "Données invalides", errors: result.error.flatten().fieldErrors });
    await storage.updatePassword(result.data.username, result.data.password);
    const admin = await storage.getUser(req.session.userId!);
    await storage.createAuditEntry("password_change", admin?.username || "admin", JSON.stringify({ targetUser: result.data.username }), getUserAgent(req));
    res.json({ ok: true });
  });

  app.get("/api/transactions", requireAuth, async (_req, res) => {
    const txs = await storage.getTransactions();
    res.json(txs);
  });

  app.post("/api/transactions", requireAuth, validate(insertTransactionSchema), async (req, res) => {
    const tx = await storage.createTransaction(req.body);
    broadcast("transaction:created", tx);
    res.json(tx);
  });

  app.post("/api/transactions/bulk", requireAdmin, async (req, res) => {
    const schema = z.array(insertTransactionSchema);
    const result = schema.safeParse(req.body);
    if (!result.success) return res.status(400).json({ message: "Données invalides", errors: result.error.flatten() });
    const created = await storage.bulkCreateTransactions(result.data);
    broadcast("transaction:bulk", { count: created.length });
    res.json(created);
  });

  app.put("/api/transactions/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const tx = await storage.updateTransaction(id, req.body);
    if (tx) broadcast("transaction:updated", tx);
    res.json(tx);
  });

  app.delete("/api/transactions/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    await storage.deleteTransaction(id);
    broadcast("transaction:deleted", { id });
    const admin = await storage.getUser(req.session.userId!);
    await storage.createAuditEntry("delete_transaction", admin?.username || "admin", JSON.stringify({ transactionId: id }), getUserAgent(req));
    res.json({ ok: true });
  });

  app.get("/api/caisse/balance", requireAuth, async (_req, res) => {
    const balance = await storage.getBalance();
    res.json(balance);
  });

  app.post("/api/caisse/reset", requireAdmin, async (req, res) => {
    const user = await storage.getUser(req.session.userId!);
    const allTx = await storage.getTransactions();
    const lastTxId = allTx.length > 0 ? Math.max(...allTx.map(t => t.id)) : 0;
    await storage.createReset({ resetDate: new Date(), resetBy: user?.username || "admin", lastTxId });
    broadcast("caisse:reset");
    await storage.createAuditEntry("caisse_reset", user?.username || "admin", JSON.stringify({ lastTxId, balance: await storage.getBalance() }), getUserAgent(req));
    res.json({ ok: true });
  });

  app.get("/api/colis", requireAuth, async (_req, res) => {
    const all = await storage.getAllColis();
    res.json(all);
  });

  app.post("/api/colis", requireAuth, validate(insertColisSchema), async (req, res) => {
    const c = await storage.createColis(req.body);
    broadcast("colis:created", c);
    res.json(c);
  });

  app.post("/api/colis/bulk", requireAdmin, async (req, res) => {
    const schema = z.array(insertColisSchema);
    const result = schema.safeParse(req.body);
    if (!result.success) return res.status(400).json({ message: "Données invalides", errors: result.error.flatten() });
    const created = await storage.bulkCreateColis(result.data);
    broadcast("colis:bulk", { count: created.length });
    res.json(created);
  });

  app.put("/api/colis/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const c = await storage.updateColis(id, req.body);
    if (c) broadcast("colis:updated", c);
    res.json(c);
  });

  app.patch("/api/colis/:id/etat", requireAuth, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const { etat, recupere } = req.body;
    await storage.updateColisEtat(id, etat, !!recupere);
    broadcast("colis:etat", { id, etat, recupere });
    res.json({ ok: true });
  });

  app.delete("/api/colis/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    await storage.deleteColis(id);
    broadcast("colis:deleted", { id });
    const admin = await storage.getUser(req.session.userId!);
    await storage.createAuditEntry("delete_colis", admin?.username || "admin", JSON.stringify({ colisId: id }), getUserAgent(req));
    res.json({ ok: true });
  });

  app.get("/api/colis-encaissements", requireAuth, async (_req, res) => {
    const all = await storage.getColisEncaissements();
    res.json(all);
  });

  const encaissementSchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    montant: z.number().int().positive(),
    nbColis: z.number().int().nonnegative(),
    moisLabel: z.string().min(1),
    lastColisId: z.number().int().nonnegative().default(0),
  });

  app.post("/api/colis-encaissements", requireAdmin, async (req, res) => {
    const result = encaissementSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: "Données invalides", errors: result.error.flatten().fieldErrors });
    }
    const { date, montant, nbColis, moisLabel, lastColisId } = result.data;
    const e = await storage.createColisEncaissement({ date, montant, nbColis, moisLabel, lastColisId });
    const admin = await storage.getUser(req.session.userId!);
    await storage.createAuditEntry("encaissement_colis", admin?.username || "admin", JSON.stringify({ montant, nbColis, moisLabel }), getUserAgent(req));
    res.json(e);
  });

  app.get("/api/factures", requireAuth, async (_req, res) => {
    const all = await storage.getAllFactures();
    res.json(all);
  });

  app.post("/api/factures", requireAuth, validate(insertFactureSchema), async (req, res) => {
    const f = await storage.createFacture(req.body);
    broadcast("facture:created", f);
    res.json(f);
  });

  app.put("/api/factures/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const f = await storage.updateFacture(id, req.body);
    if (f) broadcast("facture:updated", f);
    res.json(f);
  });

  app.delete("/api/factures/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    await storage.deleteFacture(id);
    broadcast("facture:deleted", { id });
    const admin = await storage.getUser(req.session.userId!);
    await storage.createAuditEntry("delete_facture", admin?.username || "admin", JSON.stringify({ factureId: id }), getUserAgent(req));
    res.json({ ok: true });
  });

  app.get("/api/salaires", requireAuth, async (_req, res) => {
    const all = await storage.getAllSalaires();
    res.json(all);
  });

  app.post("/api/salaires", requireAuth, async (req, res) => {
    const user = await storage.getUser(req.session.userId!);
    const isAdmin = user?.role === "administrateur";
    const body = { ...req.body };
    if (!isAdmin) {
      body.employe = user?.username || "abdessalem";
      body.saisieParEmploye = true;
    }
    const parsed = insertSalaireSchema.safeParse(body);
    if (!parsed.success) return res.status(400).json({ message: "Données invalides", errors: parsed.error.flatten() });
    const s = await storage.createSalaire(parsed.data);
    broadcast("salaire:created", s);
    res.json(s);
  });

  app.put("/api/salaires/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const s = await storage.updateSalaire(id, req.body);
    if (s) broadcast("salaire:updated", s);
    res.json(s);
  });

  app.delete("/api/salaires/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    await storage.deleteSalaire(id);
    broadcast("salaire:deleted", { id });
    const admin = await storage.getUser(req.session.userId!);
    await storage.createAuditEntry("delete_salaire", admin?.username || "admin", JSON.stringify({ salaireId: id }), getUserAgent(req));
    res.json({ ok: true });
  });

  app.get("/api/journal-depenses", requireAuth, async (_req, res) => {
    const all = await storage.getJournalDepenses();
    res.json(all);
  });

  app.post("/api/journal-depenses", requireAuth, async (req, res) => {
    const { date, montant, note } = req.body;
    if (!date || typeof date !== "string") return res.status(400).json({ message: "date invalide" });
    const m = parseInt(montant);
    if (isNaN(m) || m < 0) return res.status(400).json({ message: "montant invalide" });
    const result = await storage.upsertJournalDepense({ date, montant: m, note: note || "" });
    res.json(result);
  });

  app.put("/api/journal-depenses", requireAuth, async (req, res) => {
    const { date, montant, note } = req.body;
    if (!date || typeof date !== "string") return res.status(400).json({ message: "date invalide" });
    const m = parseInt(montant);
    if (isNaN(m) || m < 0) return res.status(400).json({ message: "montant invalide" });
    const result = await storage.upsertJournalDepense({ date, montant: m, note: note || "" });
    res.json(result);
  });

  app.get("/api/stats/:month/:year", requireAuth, async (req, res) => {
    const month = parseInt(req.params.month);
    const year = parseInt(req.params.year);
    const monthStr = String(month + 1).padStart(2, "0");
    const prefix = `${year}-${monthStr}`;
    const cacheKey = `month:${prefix}`;

    const cached = statsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json(cached.data);
    }

    const [monthTx, monthColis, monthFactures, monthSalaires] = await Promise.all([
      storage.getTransactionsByPrefix(prefix),
      storage.getColisByPrefix(prefix),
      storage.getFacturesByPrefix(prefix),
      storage.getSalairesByPrefix(prefix),
    ]);

    const totalServices = monthTx.filter(t => t.type === "Services").reduce((s, t) => s + t.montant, 0);
    const totalVentes = monthTx.filter(t => t.type === "Ventes").reduce((s, t) => s + t.montant, 0);
    const revenusColis = monthColis.filter(c => c.etat === "Livré").reduce((s, c) => s + c.prix, 0);
    const totalFactures = monthFactures.reduce((s, f) => s + f.montantTtc, 0);
    const totalSalaires = monthSalaires.reduce((s, a) => s + a.montant, 0);
    const totalRevenus = totalServices + totalVentes + revenusColis;
    const totalDepenses = totalFactures + totalSalaires;
    const soldeNet = totalRevenus - totalDepenses;

    const data = { totalServices, totalVentes, revenusColis, totalRevenus, totalFactures, totalSalaires, totalDepenses, soldeNet };
    statsCache.set(cacheKey, { data, expiresAt: Date.now() + 60_000 });
    res.json(data);
  });

  app.get("/api/stats/year/:year", requireAuth, async (req, res) => {
    const year = parseInt(req.params.year);
    const cacheKey = `year:${year}`;

    const cached = statsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json(cached.data);
    }

    const months = await Promise.all(
      Array.from({ length: 12 }, async (_, i) => {
        const monthStr = String(i + 1).padStart(2, "0");
        const prefix = `${year}-${monthStr}`;
        const [monthTx, monthColis, monthFactures, monthSalaires] = await Promise.all([
          storage.getTransactionsByPrefix(prefix),
          storage.getColisByPrefix(prefix),
          storage.getFacturesByPrefix(prefix),
          storage.getSalairesByPrefix(prefix),
        ]);
        const totalServices = monthTx.filter(t => t.type === "Services").reduce((s, t) => s + t.montant, 0);
        const totalVentes = monthTx.filter(t => t.type === "Ventes").reduce((s, t) => s + t.montant, 0);
        const revenusColis = monthColis.filter(c => c.etat === "Livré").reduce((s, c) => s + c.prix, 0);
        const totalFactures = monthFactures.reduce((s, f) => s + f.montantTtc, 0);
        const totalSalaires = monthSalaires.reduce((s, a) => s + a.montant, 0);
        const totalRevenus = totalServices + totalVentes + revenusColis;
        const totalDepenses = totalFactures + totalSalaires;
        return { month: i, totalServices, totalVentes, revenusColis, totalRevenus, totalFactures, totalSalaires, totalDepenses, soldeNet: totalRevenus - totalDepenses };
      })
    );

    statsCache.set(cacheKey, { data: months, expiresAt: Date.now() + 60_000 });
    res.json(months);
  });

  app.get("/api/salary-config", requireAuth, async (_req, res) => {
    const configs = await storage.getSalaryConfigs();
    res.json(configs);
  });

  app.post("/api/salary-config", requireAdmin, async (req, res) => {
    const config = await storage.upsertSalaryConfig(req.body);
    res.json(config);
  });

  app.get("/api/salary-payments", requireAdmin, async (_req, res) => {
    const payments = await storage.getSalaryPayments();
    res.json(payments);
  });

  app.post("/api/salary-payments", requireAdmin, async (req, res) => {
    const { employe, mois, vire, dateVirement } = req.body;
    if (!employe || !mois) return res.status(400).json({ message: "employe et mois sont requis" });
    const payment = await storage.upsertSalaryPayment({ employe, mois, vire: !!vire, dateVirement: dateVirement || null });
    res.json(payment);
  });

  app.get("/api/attendance", requireAuth, async (_req, res) => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const todayDate = today.getDate();

    const existingAll = await storage.getAttendance();
    const existingDates = new Set(
      existingAll.filter(a => a.employe === "abdessalem").map(a => a.date)
    );

    for (let day = 1; day <= todayDate; day++) {
      const d = new Date(year, month, day);
      if (d.getDay() === 0) continue;
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (!existingDates.has(dateStr)) {
        await storage.upsertAttendance({ date: dateStr, employe: "abdessalem", present: true, status: "Présent", note: null });
      }
    }

    const all = await storage.getAttendance();
    res.json(all);
  });

  app.post("/api/attendance", requireAuth, async (req, res) => {
    const validStatuses = ["Présent", "Absent", "Congé"];
    const status = req.body.status || "Présent";
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: "Statut invalide" });
    }
    const a = await storage.upsertAttendance({ ...req.body, status });
    res.json(a);
  });

  app.delete("/api/attendance/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteAttendance(id);
    res.json({ ok: true });
  });

  app.get("/api/daily-notes", requireAuth, async (_req, res) => {
    const notes = await storage.getDailyNotes();
    res.json(notes);
  });

  app.post("/api/daily-notes", requireAuth, async (req, res) => {
    const n = await storage.createDailyNote(req.body);
    res.json(n);
  });

  app.put("/api/daily-notes/:id", requireAuth, async (req, res) => {
    const id = parseInt(req.params.id);
    const n = await storage.updateDailyNote(id, req.body.note);
    res.json(n);
  });

  app.delete("/api/daily-notes/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteDailyNote(id);
    res.json({ ok: true });
  });

  app.get("/api/sticky-note", requireAuth, async (_req, res) => {
    const content = await storage.getStickyNote();
    res.json({ content });
  });

  app.put("/api/sticky-note", requireAuth, async (req, res) => {
    const { content } = req.body;
    await storage.updateStickyNote(content || "");
    res.json({ ok: true });
  });

  app.get("/api/backup", requireAdmin, async (_req, res) => {
    const txs = await storage.getTransactions();
    const colisData = await storage.getAllColis();
    const facturesData = await storage.getAllFactures();
    const salairesData = await storage.getAllSalaires();
    const salaryConfigData = await storage.getSalaryConfigs();
    const attendanceData = await storage.getAttendance();
    const dailyNotesData = await storage.getDailyNotes();

    const data = {
      exportDate: new Date().toISOString(),
      version: "1.0",
      summary: {
        transactions: txs.length,
        colis: colisData.length,
        factures: facturesData.length,
        salaires: salairesData.length,
        salaryConfig: salaryConfigData.length,
        attendance: attendanceData.length,
        dailyNotes: dailyNotesData.length,
      },
      transactions: txs,
      colis: colisData,
      factures: facturesData,
      salaires: salairesData,
      salaryConfig: salaryConfigData,
      attendance: attendanceData,
      dailyNotes: dailyNotesData,
    };
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename=backup_registre_${new Date().toISOString().slice(0, 10)}.json`);
    res.json(data);
  });

  const restoreTransactionSchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    type: z.string().min(1),
    description: z.string().optional().default(""),
    montant: z.number().int().positive(),
    createdBy: z.string().optional().default("import"),
    created_by: z.string().optional(),
  }).transform(t => ({
    date: t.date, type: t.type, description: t.description || t.type,
    montant: t.montant, createdBy: t.createdBy || t.created_by || "import",
  }));

  const restoreColisSchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    designation: z.string().min(1),
    prix: z.number().int().positive(),
    etat: z.enum(["En cours", "Livré", "Annulé"]).optional().default("En cours"),
    recupere: z.boolean().optional().default(false),
  });

  const restoreFactureSchema = z.object({
    ref: z.string().min(1),
    dateFact: z.string().optional(), date_fact: z.string().optional(),
    fournisseur: z.string().min(1),
    matricule: z.string().min(1),
    montantTtc: z.number().int().positive().optional(), montant_ttc: z.number().int().positive().optional(),
    datePaiement: z.string().optional(), date_paiement: z.string().optional(),
    note: z.string().nullable().optional(),
  }).transform(f => ({
    ref: f.ref, dateFact: f.dateFact || f.date_fact || "",
    fournisseur: f.fournisseur, matricule: f.matricule,
    montantTtc: f.montantTtc || f.montant_ttc || 0,
    datePaiement: f.datePaiement || f.date_paiement || "",
    note: f.note || null,
  }));

  const restoreSalaireSchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    motif: z.string().min(1),
    montant: z.number().int().positive(),
    employe: z.string().optional().default("abdessalem"),
  });

  const restoreBackupSchema = z.object({
    transactions: z.array(restoreTransactionSchema).optional().default([]),
    colis: z.array(restoreColisSchema).optional().default([]),
    factures: z.array(restoreFactureSchema).optional().default([]),
    salaires: z.array(restoreSalaireSchema).optional().default([]),
  }).passthrough();

  app.post("/api/restore", requireAdmin, async (req, res) => {
    try {
      const parsed = restoreBackupSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Format de sauvegarde invalide", errors: parsed.error.flatten() });
      }
      const toInsert: any = {};
      if (parsed.data.transactions.length) toInsert.transactions = parsed.data.transactions;
      if (parsed.data.colis.length) toInsert.colis = parsed.data.colis;
      if (parsed.data.factures.length) toInsert.factures = parsed.data.factures;
      if (parsed.data.salaires.length) toInsert.salaires = parsed.data.salaires;
      await storage.restoreBackup(toInsert);
      broadcast("backup:restored");
      const admin = await storage.getUser(req.session.userId!);
      await storage.createAuditEntry("restore_backup", admin?.username || "admin", JSON.stringify({
        transactions: parsed.data.transactions.length,
        colis: parsed.data.colis.length,
        factures: parsed.data.factures.length,
        salaires: parsed.data.salaires.length,
      }), getUserAgent(req));
      res.json({ ok: true, message: "Restauration effectuée avec succès" });
    } catch (error: any) {
      res.status(500).json({ message: "Erreur lors de la restauration: " + (error.message || "erreur inconnue") });
    }
  });

  return httpServer;
}
