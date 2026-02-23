import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import session from "express-session";
import memorystore from "memorystore";
import { storage } from "./storage";
import { seedDatabase } from "./seed";

const MemoryStore = memorystore(session);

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

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use(
    session({
      secret: process.env.SESSION_SECRET || "registre-de-caisse-secret-key",
      resave: false,
      saveUninitialized: false,
      store: new MemoryStore({ checkPeriod: 86400000 }),
      cookie: { maxAge: 7 * 24 * 60 * 60 * 1000, secure: false },
    })
  );

  await seedDatabase();

  app.post("/api/auth/login", async (req, res) => {
    const { username, password } = req.body;
    const user = await storage.getUserByUsername(username);
    if (!user || user.password !== password) {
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
    const { username, password } = req.body;
    await storage.updatePassword(username, password);
    res.json({ ok: true });
  });

  app.get("/api/transactions", requireAuth, async (_req, res) => {
    const txs = await storage.getTransactions();
    res.json(txs);
  });

  app.post("/api/transactions", requireAuth, async (req, res) => {
    const tx = await storage.createTransaction(req.body);
    res.json(tx);
  });

  app.put("/api/transactions/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    const tx = await storage.updateTransaction(id, req.body);
    res.json(tx);
  });

  app.delete("/api/transactions/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteTransaction(id);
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
    res.json({ ok: true });
  });

  app.get("/api/colis", requireAuth, async (_req, res) => {
    const all = await storage.getAllColis();
    res.json(all);
  });

  app.post("/api/colis", requireAuth, async (req, res) => {
    const c = await storage.createColis(req.body);
    res.json(c);
  });

  app.put("/api/colis/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    const c = await storage.updateColis(id, req.body);
    res.json(c);
  });

  app.patch("/api/colis/:id/etat", requireAuth, async (req, res) => {
    const id = parseInt(req.params.id);
    const { etat, recupere } = req.body;
    await storage.updateColisEtat(id, etat, !!recupere);
    res.json({ ok: true });
  });

  app.delete("/api/colis/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteColis(id);
    res.json({ ok: true });
  });

  app.get("/api/factures", requireAuth, async (_req, res) => {
    const all = await storage.getAllFactures();
    res.json(all);
  });

  app.post("/api/factures", requireAuth, async (req, res) => {
    const f = await storage.createFacture(req.body);
    res.json(f);
  });

  app.put("/api/factures/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    const f = await storage.updateFacture(id, req.body);
    res.json(f);
  });

  app.delete("/api/factures/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteFacture(id);
    res.json({ ok: true });
  });

  app.get("/api/salaires", requireAuth, async (_req, res) => {
    const all = await storage.getAllSalaires();
    res.json(all);
  });

  app.post("/api/salaires", requireAuth, async (req, res) => {
    const s = await storage.createSalaire(req.body);
    res.json(s);
  });

  app.put("/api/salaires/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    const s = await storage.updateSalaire(id, req.body);
    res.json(s);
  });

  app.delete("/api/salaires/:id", requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteSalaire(id);
    res.json({ ok: true });
  });

  app.get("/api/stats/:month/:year", requireAuth, async (req, res) => {
    const month = parseInt(req.params.month);
    const year = parseInt(req.params.year);
    const monthStr = String(month + 1).padStart(2, "0");
    const prefix = `${year}-${monthStr}`;

    const allTx = await storage.getTransactions();
    const monthTx = allTx.filter(t => t.date.startsWith(prefix));
    const totalServices = monthTx.filter(t => t.type === "Services").reduce((s, t) => s + t.montant, 0);
    const totalVentes = monthTx.filter(t => t.type === "Ventes").reduce((s, t) => s + t.montant, 0);

    const allColis = await storage.getAllColis();
    const monthColis = allColis.filter(c => c.date.startsWith(prefix));
    const revenusColis = monthColis.filter(c => c.etat === "Livré").reduce((s, c) => s + c.prix, 0);

    const allFactures = await storage.getAllFactures();
    const monthFactures = allFactures.filter(f => f.dateFact.startsWith(prefix));
    const totalFactures = monthFactures.reduce((s, f) => s + f.montantTtc, 0);

    const allSalaires = await storage.getAllSalaires();
    const monthSalaires = allSalaires.filter(s => s.date.startsWith(prefix));
    const totalSalaires = monthSalaires.reduce((s, a) => s + a.montant, 0);

    const totalRevenus = totalServices + totalVentes + revenusColis;
    const totalDepenses = totalFactures + totalSalaires;
    const soldeNet = totalRevenus - totalDepenses;

    res.json({ totalServices, totalVentes, revenusColis, totalRevenus, totalFactures, totalSalaires, totalDepenses, soldeNet });
  });

  app.get("/api/stats/year/:year", requireAuth, async (req, res) => {
    const year = parseInt(req.params.year);
    const allTx = await storage.getTransactions();
    const allColis = await storage.getAllColis();
    const allFactures = await storage.getAllFactures();
    const allSalaires = await storage.getAllSalaires();

    const months = Array.from({ length: 12 }, (_, i) => {
      const monthStr = String(i + 1).padStart(2, "0");
      const prefix = `${year}-${monthStr}`;

      const monthTx = allTx.filter(t => t.date.startsWith(prefix));
      const totalServices = monthTx.filter(t => t.type === "Services").reduce((s, t) => s + t.montant, 0);
      const totalVentes = monthTx.filter(t => t.type === "Ventes").reduce((s, t) => s + t.montant, 0);
      const revenusColis = allColis.filter(c => c.date.startsWith(prefix) && c.etat === "Livré").reduce((s, c) => s + c.prix, 0);
      const totalFactures = allFactures.filter(f => f.dateFact.startsWith(prefix)).reduce((s, f) => s + f.montantTtc, 0);
      const totalSalaires = allSalaires.filter(s => s.date.startsWith(prefix)).reduce((s, a) => s + a.montant, 0);
      const totalRevenus = totalServices + totalVentes + revenusColis;
      const totalDepenses = totalFactures + totalSalaires;

      return { month: i, totalServices, totalVentes, revenusColis, totalRevenus, totalFactures, totalSalaires, totalDepenses, soldeNet: totalRevenus - totalDepenses };
    });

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
    const data = {
      exportDate: new Date().toISOString(),
      transactions: await storage.getTransactions(),
      colis: await storage.getAllColis(),
      factures: await storage.getAllFactures(),
      salaires: await storage.getAllSalaires(),
      salaryConfig: await storage.getSalaryConfigs(),
      attendance: await storage.getAttendance(),
      dailyNotes: await storage.getDailyNotes(),
    };
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename=backup_registre_${new Date().toISOString().slice(0, 10)}.json`);
    res.json(data);
  });

  return httpServer;
}
