import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import rateLimit from "express-rate-limit";
import { WebSocketServer, WebSocket } from "ws";
import { z } from "zod";
import { createInsertSchema } from "drizzle-zod";
import { getTableName } from "drizzle-orm";
import { storage, BACKUP_TABLES, type BackupTable } from "./storage";
import { db, pool } from "./db";
import { buildBackup, listAutoBackups, startAutoBackup, BACKUP_DIR, BACKUP_FILE, BACKUP_VERSION } from "./backup";
import { MONEY_COLUMNS } from "./seed";
import { todayLocal } from "./dates";
import { seedDatabase } from "./seed";
import {
  insertTransactionSchema,
  insertColisSchema,
  insertFactureSchema,
  insertSalaireSchema,
  insertSalaryConfigSchema,
  insertAttendanceSchema,
  insertDailyNoteSchema,
  transactions, colis, salaires, caisseResets,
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

const idParam = (req: Request) => parseInt(String(req.params.id), 10);
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function currentUsername(req: Request): Promise<string> {
  const user = await storage.getUser(req.session.userId!);
  return user?.username || "inconnu";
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
  if (type.startsWith("transaction:") || type.startsWith("colis:") || type.startsWith("facture:") || type.startsWith("salaire:") || type === "caisse:reset" || type === "backup:restored") {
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

  const sessionMiddleware = session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: new PgStore({
      pool,
      createTableIfMissing: true,
    }),
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    },
  });
  app.use(sessionMiddleware);

  // WebSocket réservé aux utilisateurs connectés : les messages contiennent des données de caisse.
  wss = new WebSocketServer({ noServer: true });
  httpServer.on("upgrade", (req, socket, head) => {
    if (!req.url?.startsWith("/ws")) return; // autres upgrades (HMR Vite en dev)
    sessionMiddleware(req as any, {} as any, () => {
      if (!(req as any).session?.userId) {
        socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
    });
  });

  // Toute route avec :id exige un entier positif
  app.param("id", (req, res, next, value) => {
    if (!/^\d+$/.test(String(value))) return res.status(400).json({ message: "ID invalide" });
    next();
  });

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
      await pool.query("SELECT 1");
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
    // Nouvel identifiant de session à chaque connexion (évite la fixation de session)
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ message: "Erreur de session" });
      req.session.userId = user.id;
      res.json({ id: user.id, username: user.username, role: user.role, password: "" });
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ message: "Non authentifié" });
    const user = await storage.getUser(req.session.userId);
    if (!user) return res.status(401).json({ message: "Non authentifié" });
    res.json({ id: user.id, username: user.username, role: user.role, password: "" });
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(() => {
      res.clearCookie("connect.sid");
      res.json({ ok: true });
    });
  });

  app.put("/api/auth/password", requireAdmin, async (req, res) => {
    const schema = z.object({ username: z.string().min(1), password: z.string().min(6) });
    const result = schema.safeParse(req.body);
    if (!result.success) return res.status(400).json({ message: "Données invalides", errors: result.error.flatten().fieldErrors });
    if (!(await storage.getUserByUsername(result.data.username))) return res.status(404).json({ message: "Utilisateur inconnu" });
    await storage.updatePassword(result.data.username, result.data.password);
    const admin = await storage.getUser(req.session.userId!);
    await storage.createAuditEntry("password_change", admin?.username || "admin", JSON.stringify({ targetUser: result.data.username }), getUserAgent(req));
    res.json({ ok: true });
  });

  app.get("/api/transactions", requireAuth, async (_req, res) => {
    const txs = await storage.getTransactions();
    res.json(txs);
  });

  // Services / Ventes : montant positif. Sortie de caisse : le client envoie un montant positif
  // et un motif, le serveur l'enregistre en négatif pour qu'il soit déduit du solde.
  const newTransactionSchema = z.object({
    date: dateSchema,
    type: z.enum(["Services", "Ventes", "Sortie"]),
    description: z.string().trim().max(200).optional().default(""),
    montant: z.number().int().positive().max(100_000_000),
    clientRef: z.string().min(8).max(64).optional(),
  }).refine(t => t.type !== "Sortie" || t.description.length > 0, { message: "Motif obligatoire pour une sortie", path: ["description"] });

  app.post("/api/transactions", requireAuth, validate(newTransactionSchema), async (req, res) => {
    const { date, type, description, montant, clientRef } = req.body;
    const tx = await storage.createTransaction({
      date, type, clientRef: clientRef ?? null,
      description: description || type,
      montant: type === "Sortie" ? -montant : montant,
      createdBy: await currentUsername(req),
    });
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

  app.put("/api/transactions/:id", requireAdmin, validate(insertTransactionSchema.partial()), async (req, res) => {
    const id = idParam(req);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const tx = await storage.updateTransaction(id, req.body);
    if (tx) broadcast("transaction:updated", tx);
    res.json(tx);
  });

  // L'admin supprime tout. L'employé peut annuler sa propre saisie pendant 15 minutes,
  // tant que la caisse n'a pas été clôturée entre-temps.
  const UNDO_WINDOW_MS = 15 * 60 * 1000;
  app.delete("/api/transactions/:id", requireAuth, async (req, res) => {
    const id = idParam(req);
    const user = await storage.getUser(req.session.userId!);
    const tx = await storage.getTransaction(id);
    if (!tx) return res.status(404).json({ message: "Transaction introuvable" });
    if (user?.role !== "administrateur") {
      const lastReset = await storage.getLastReset();
      const recent = tx.createdAt && Date.now() - new Date(tx.createdAt).getTime() < UNDO_WINDOW_MS;
      if (tx.createdBy !== user?.username || !recent || (lastReset && tx.id <= lastReset.lastTxId)) {
        return res.status(403).json({ message: "Seules vos saisies de moins de 15 minutes peuvent être annulées." });
      }
    }
    await storage.deleteTransaction(id);
    broadcast("transaction:deleted", { id });
    await storage.createAuditEntry("delete_transaction", user?.username || "inconnu", JSON.stringify({ transactionId: id, type: tx.type, montant: tx.montant, date: tx.date }), getUserAgent(req));
    res.json({ ok: true });
  });

  app.get("/api/caisse/balance", requireAuth, async (_req, res) => {
    const balance = await storage.getBalance();
    res.json(balance);
  });

  // Clôture de journée : espèces comptées (millimes) ; au-delà de 2 DT d'écart, un commentaire est exigé.
  const ECART_TOLERE = 2000;
  const clotureSchema = z.object({
    especesComptees: z.number().int().nonnegative().max(100_000_000),
    commentaire: z.string().trim().max(500).optional().default(""),
  });
  app.post("/api/caisse/reset", requireAdmin, validate(clotureSchema), async (req, res) => {
    const username = await currentUsername(req);
    const { especesComptees, commentaire } = req.body;
    const ecart = especesComptees - (await storage.getBalance());
    if (Math.abs(ecart) > ECART_TOLERE && !commentaire) {
      return res.status(400).json({ message: "Écart de plus de 2 DT : expliquez-le dans le commentaire.", ecart });
    }
    const reset = await storage.createReset(username, especesComptees, commentaire || null);
    broadcast("caisse:reset");
    await storage.createAuditEntry("caisse_reset", username, JSON.stringify({
      lastTxId: reset.lastTxId, balance: reset.soldeTheorique, especesComptees, ecart: especesComptees - (reset.soldeTheorique ?? 0),
    }), getUserAgent(req));
    res.json(reset);
  });

  app.get("/api/caisse/clotures", requireAdmin, async (_req, res) => {
    res.json(await storage.getClotures());
  });

  app.get("/api/employees", requireAuth, async (_req, res) => {
    res.json(await storage.getEmployees());
  });

  const newEmployeeSchema = z.object({
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{2,30}$/, "2 à 30 caractères : lettres, chiffres, . _ -"),
    password: z.string().min(6),
  });
  app.post("/api/employees", requireAdmin, validate(newEmployeeSchema), async (req, res) => {
    if (await storage.getUserByUsername(req.body.username)) return res.status(409).json({ message: "Ce nom d'utilisateur existe déjà" });
    const u = await storage.createUser({ username: req.body.username, password: req.body.password, role: "employe" });
    broadcast("employees:updated");
    await storage.createAuditEntry("create_employee", await currentUsername(req), JSON.stringify({ username: u.username }), getUserAgent(req));
    res.json({ id: u.id, username: u.username });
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

  app.put("/api/colis/:id", requireAdmin, validate(insertColisSchema.partial()), async (req, res) => {
    const id = idParam(req);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const c = await storage.updateColis(id, req.body);
    if (c) broadcast("colis:updated", c);
    res.json(c);
  });

  const colisEtatSchema = z.object({ etat: z.enum(["En cours", "Livré", "Annulé"]), recupere: z.boolean().optional() });

  app.patch("/api/colis/:id/etat", requireAuth, validate(colisEtatSchema), async (req, res) => {
    const id = idParam(req);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const { etat, recupere } = req.body;
    await storage.updateColisEtat(id, etat, !!recupere);
    broadcast("colis:etat", { id, etat, recupere });
    res.json({ ok: true });
  });

  app.delete("/api/colis/:id", requireAdmin, async (req, res) => {
    const id = idParam(req);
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
    date: dateSchema,
    moisLabel: z.string().min(1),
  });

  // Le serveur calcule lui-même le montant à partir des colis livrés non encaissés.
  app.post("/api/colis-encaissements", requireAdmin, validate(encaissementSchema), async (req, res) => {
    const e = await storage.encaisserColis(req.body.date, req.body.moisLabel);
    if (!e) return res.status(409).json({ message: "Aucun colis livré à encaisser" });
    broadcast("colis:encaissement", e);
    await storage.createAuditEntry("encaissement_colis", await currentUsername(req), JSON.stringify({ montant: e.montant, nbColis: e.nbColis, moisLabel: e.moisLabel }), getUserAgent(req));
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

  app.put("/api/factures/:id", requireAdmin, validate(insertFactureSchema.partial()), async (req, res) => {
    const id = idParam(req);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const f = await storage.updateFacture(id, req.body);
    if (f) broadcast("facture:updated", f);
    res.json(f);
  });

  app.delete("/api/factures/:id", requireAdmin, async (req, res) => {
    const id = idParam(req);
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
      body.employe = user?.username;
      body.saisieParEmploye = true;
    }
    const parsed = insertSalaireSchema.safeParse(body);
    if (!parsed.success) return res.status(400).json({ message: "Données invalides", errors: parsed.error.flatten() });
    const s = await storage.createSalaire(parsed.data);
    broadcast("salaire:created", s);
    res.json(s);
  });

  app.put("/api/salaires/:id", requireAdmin, validate(insertSalaireSchema.partial()), async (req, res) => {
    const id = idParam(req);
    if (isNaN(id)) return res.status(400).json({ message: "ID invalide" });
    const s = await storage.updateSalaire(id, req.body);
    if (s) broadcast("salaire:updated", s);
    res.json(s);
  });

  app.delete("/api/salaires/:id", requireAdmin, async (req, res) => {
    const id = idParam(req);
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

  const journalDepenseSchema = z.object({
    date: dateSchema,
    montant: z.coerce.number().int().nonnegative(),
    note: z.string().optional().default(""),
  });
  const upsertJournal = async (req: Request, res: Response) => {
    const result = await storage.upsertJournalDepense(req.body);
    broadcast("journal:updated", result);
    res.json(result);
  };
  app.post("/api/journal-depenses", requireAuth, validate(journalDepenseSchema), upsertJournal);
  app.put("/api/journal-depenses", requireAuth, validate(journalDepenseSchema), upsertJournal);

  app.get("/api/stats/:month/:year", requireAuth, async (req, res) => {
    const month = parseInt(String(req.params.month), 10);
    const year = parseInt(String(req.params.year), 10);
    if (!(month >= 0 && month <= 11) || !(year >= 2000 && year <= 2100)) return res.status(400).json({ message: "Mois ou année invalide" });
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
    const totalSorties = -monthTx.filter(t => t.type === "Sortie").reduce((s, t) => s + t.montant, 0);
    const revenusColis = monthColis.filter(c => c.etat === "Livré").reduce((s, c) => s + c.prix, 0);
    const totalFactures = monthFactures.reduce((s, f) => s + f.montantTtc, 0);
    const totalSalaires = monthSalaires.reduce((s, a) => s + a.montant, 0);
    const totalRevenus = totalServices + totalVentes + revenusColis;
    const totalDepenses = totalFactures + totalSalaires + totalSorties;
    const soldeNet = totalRevenus - totalDepenses;

    const data = { totalServices, totalVentes, revenusColis, totalRevenus, totalFactures, totalSalaires, totalSorties, totalDepenses, soldeNet };
    statsCache.set(cacheKey, { data, expiresAt: Date.now() + 60_000 });
    res.json(data);
  });

  app.get("/api/stats/year/:year", requireAuth, async (req, res) => {
    const year = parseInt(String(req.params.year), 10);
    if (!(year >= 2000 && year <= 2100)) return res.status(400).json({ message: "Année invalide" });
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
        const totalSorties = -monthTx.filter(t => t.type === "Sortie").reduce((s, t) => s + t.montant, 0);
        const revenusColis = monthColis.filter(c => c.etat === "Livré").reduce((s, c) => s + c.prix, 0);
        const totalFactures = monthFactures.reduce((s, f) => s + f.montantTtc, 0);
        const totalSalaires = monthSalaires.reduce((s, a) => s + a.montant, 0);
        const totalRevenus = totalServices + totalVentes + revenusColis;
        const totalDepenses = totalFactures + totalSalaires + totalSorties;
        return { month: i, totalServices, totalVentes, revenusColis, totalRevenus, totalFactures, totalSalaires, totalSorties, totalDepenses, soldeNet: totalRevenus - totalDepenses };
      })
    );

    statsCache.set(cacheKey, { data: months, expiresAt: Date.now() + 60_000 });
    res.json(months);
  });

  app.get("/api/salary-config", requireAuth, async (_req, res) => {
    const configs = await storage.getSalaryConfigs();
    res.json(configs);
  });

  app.post("/api/salary-config", requireAdmin, validate(insertSalaryConfigSchema), async (req, res) => {
    const config = await storage.upsertSalaryConfig(req.body);
    broadcast("salary:updated");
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
    broadcast("salary:updated");
    res.json(payment);
  });

  app.get("/api/attendance", requireAuth, async (_req, res) => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const todayDate = today.getDate();

    const existingAll = await storage.getAttendance();
    let filled = false;
    // Jours ouvrés (hors dimanche) du mois en cours sans saisie : présents par défaut, pour chaque employé
    for (const emp of await storage.getEmployees()) {
      const existingDates = new Set(existingAll.filter(a => a.employe === emp.username).map(a => a.date));
      const missing: string[] = [];
      for (let day = 1; day <= todayDate; day++) {
        const d = new Date(year, month, day);
        if (d.getDay() === 0) continue;
        const dateStr = todayLocal(d);
        if (!existingDates.has(dateStr)) missing.push(dateStr);
      }
      if (missing.length) {
        await storage.fillMissingAttendance(emp.username, missing);
        filled = true;
      }
    }
    res.json(filled ? await storage.getAttendance() : existingAll);
  });

  const attendanceSchema = insertAttendanceSchema.extend({
    date: dateSchema,
    status: z.enum(["Présent", "Absent", "Congé"]).default("Présent"),
  });

  app.post("/api/attendance", requireAdmin, validate(attendanceSchema), async (req, res) => {
    const a = await storage.upsertAttendance(req.body);
    broadcast("attendance:updated");
    res.json(a);
  });

  app.delete("/api/attendance/:id", requireAdmin, async (req, res) => {
    const id = idParam(req);
    await storage.deleteAttendance(id);
    broadcast("attendance:updated");
    res.json({ ok: true });
  });

  app.get("/api/daily-notes", requireAuth, async (_req, res) => {
    const notes = await storage.getDailyNotes();
    res.json(notes);
  });

  app.post("/api/daily-notes", requireAuth, validate(insertDailyNoteSchema.extend({ createdBy: z.string().optional() })), async (req, res) => {
    const n = await storage.createDailyNote({ ...req.body, createdBy: await currentUsername(req) });
    broadcast("notes:updated");
    res.json(n);
  });

  app.put("/api/daily-notes/:id", requireAuth, async (req, res) => {
    const id = idParam(req);
    if (typeof req.body?.note !== "string") return res.status(400).json({ message: "note invalide" });
    const n = await storage.updateDailyNote(id, req.body.note);
    broadcast("notes:updated");
    res.json(n);
  });

  app.delete("/api/daily-notes/:id", requireAdmin, async (req, res) => {
    const id = idParam(req);
    await storage.deleteDailyNote(id);
    broadcast("notes:updated");
    res.json({ ok: true });
  });

  app.get("/api/sticky-note", requireAuth, async (_req, res) => {
    const content = await storage.getStickyNote();
    res.json({ content });
  });

  app.put("/api/sticky-note", requireAuth, async (req, res) => {
    const content = typeof req.body?.content === "string" ? req.body.content : "";
    await storage.updateStickyNote(content);
    res.json({ ok: true });
  });

  // Sauvegarde complète : toutes les tables métier, avec leurs ids.
  app.get("/api/backup", requireAdmin, async (_req, res) => {
    res.setHeader("Content-Disposition", `attachment; filename=backup_registre_${todayLocal()}.json`);
    res.json(await buildBackup());
  });

  app.get("/api/auto-backups", requireAdmin, async (_req, res) => {
    res.json({ dir: BACKUP_DIR, files: await listAutoBackups() });
  });

  app.get("/api/auto-backups/:name", requireAdmin, async (req, res) => {
    const name = String(req.params.name);
    if (!BACKUP_FILE.test(name)) return res.status(400).json({ message: "Nom de fichier invalide" });
    res.download(`${BACKUP_DIR}/${name}`, name, (err) => { if (err && !res.headersSent) res.status(404).json({ message: "Fichier introuvable" }); });
  });

  // Les anciennes sauvegardes peuvent avoir des clés en snake_case (created_by, montant_ttc…)
  const camelKeys = (v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).map(([k, val]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), val]))
      : v;
  const rowsOf = (schema: z.ZodTypeAny) => z.array(z.preprocess(camelKeys, schema)).optional();
  const restoreSchemas: Record<BackupTable, z.ZodTypeAny> = {
    transactions: rowsOf(createInsertSchema(transactions, {
      date: dateSchema, description: z.string().default(""), createdBy: z.string().default("import"),
      createdAt: z.coerce.date().nullable().optional(),
    })),
    caisseResets: rowsOf(createInsertSchema(caisseResets, { resetDate: z.coerce.date() })),
    colis: rowsOf(createInsertSchema(colis, { date: dateSchema })),
    colisEncaissements: rowsOf(createInsertSchema(BACKUP_TABLES.colisEncaissements)),
    factures: rowsOf(createInsertSchema(BACKUP_TABLES.factures)),
    salaires: rowsOf(createInsertSchema(salaires, { date: dateSchema })),
    journalDepenses: rowsOf(createInsertSchema(BACKUP_TABLES.journalDepenses)),
    salaryConfig: rowsOf(createInsertSchema(BACKUP_TABLES.salaryConfig)),
    salaryPayments: rowsOf(createInsertSchema(BACKUP_TABLES.salaryPayments)),
    attendance: rowsOf(createInsertSchema(BACKUP_TABLES.attendance)),
    dailyNotes: rowsOf(createInsertSchema(BACKUP_TABLES.dailyNotes)),
    stickyNotes: rowsOf(createInsertSchema(BACKUP_TABLES.stickyNotes)),
  };
  const restoreBackupSchema = z.object(restoreSchemas).passthrough();

  // Restauration = remplacement des tables présentes dans le fichier, en une seule transaction.
  app.post("/api/restore", requireAdmin, async (req, res) => {
    const parsed = restoreBackupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Format de sauvegarde invalide", errors: parsed.error.flatten() });
    }
    const toRestore: Partial<Record<BackupTable, Record<string, unknown>[]>> = {};
    for (const key of Object.keys(BACKUP_TABLES) as BackupTable[]) {
      if (parsed.data[key]) toRestore[key] = parsed.data[key];
    }
    // Sauvegardes d'avant la version 3.0 : montants en dinars entiers, à convertir en millimes
    if ((req.body as any)?.moneyUnit !== "millimes") {
      for (const key of Object.keys(toRestore) as BackupTable[]) {
        const table = BACKUP_TABLES[key];
        const moneyKeys = MONEY_COLUMNS.filter(([t]) => t === getTableName(table)).map(([, col]) => col.replace(/_([a-z])/g, (_, c) => c.toUpperCase()));
        for (const row of toRestore[key]!) for (const k of moneyKeys) if (typeof row[k] === "number") row[k] = (row[k] as number) * 1000;
      }
    }
    await storage.restoreBackup(toRestore);
    broadcast("backup:restored");
    await storage.createAuditEntry("restore_backup", await currentUsername(req), JSON.stringify(
      Object.fromEntries(Object.entries(toRestore).map(([k, rows]) => [k, rows!.length]))
    ), getUserAgent(req));
    res.json({ ok: true, message: "Restauration effectuée avec succès" });
  });

  startAutoBackup();
  return httpServer;
}
