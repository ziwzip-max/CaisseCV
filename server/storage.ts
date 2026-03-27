import { db } from "./db";
import { eq, desc, and, gte, sql, like } from "drizzle-orm";
import bcrypt from "bcrypt";
import {
  users, transactions, caisseResets, colis, colisEncaissements, factures, salaires,
  salaryConfig, salaryPayments, attendance, dailyNotes, stickyNotes, auditLog, journalDepenses,
  type User, type InsertUser,
  type Transaction, type InsertTransaction,
  type CaisseReset, type InsertCaisseReset,
  type Colis, type InsertColis,
  type ColisEncaissement, type InsertColisEncaissement,
  type Facture, type InsertFacture,
  type Salaire, type InsertSalaire,
  type SalaryConfig, type InsertSalaryConfig,
  type SalaryPayment, type InsertSalaryPayment,
  type Attendance, type InsertAttendance,
  type DailyNote, type InsertDailyNote,
  type JournalDepense, type InsertJournalDepense,
  type AuditLog,
} from "@shared/schema";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updatePassword(username: string, password: string): Promise<void>;
  verifyPassword(storedHash: string, plaintext: string): Promise<boolean>;
  bulkCreateTransactions(txs: InsertTransaction[]): Promise<Transaction[]>;
  bulkCreateColis(items: InsertColis[]): Promise<Colis[]>;
  restoreBackup(data: {
    transactions?: InsertTransaction[];
    colis?: InsertColis[];
    factures?: InsertFacture[];
    salaires?: InsertSalaire[];
    salaryConfig?: InsertSalaryConfig[];
    attendance?: InsertAttendance[];
    dailyNotes?: InsertDailyNote[];
  }): Promise<void>;

  getTransactions(): Promise<Transaction[]>;
  createTransaction(tx: InsertTransaction): Promise<Transaction>;
  updateTransaction(id: number, tx: Partial<InsertTransaction>): Promise<Transaction | undefined>;
  deleteTransaction(id: number): Promise<void>;

  getBalance(): Promise<number>;
  getLastReset(): Promise<CaisseReset | undefined>;
  createReset(reset: InsertCaisseReset): Promise<CaisseReset>;

  getAllColis(): Promise<Colis[]>;
  createColis(c: InsertColis): Promise<Colis>;
  updateColis(id: number, c: Partial<InsertColis>): Promise<Colis | undefined>;
  updateColisEtat(id: number, etat: string, recupere: boolean): Promise<void>;
  deleteColis(id: number): Promise<void>;

  getColisEncaissements(): Promise<ColisEncaissement[]>;
  createColisEncaissement(e: InsertColisEncaissement): Promise<ColisEncaissement>;

  getAllFactures(): Promise<Facture[]>;
  createFacture(f: InsertFacture): Promise<Facture>;
  updateFacture(id: number, f: Partial<InsertFacture>): Promise<Facture | undefined>;
  deleteFacture(id: number): Promise<void>;

  getAllSalaires(): Promise<Salaire[]>;
  createSalaire(s: InsertSalaire): Promise<Salaire>;
  updateSalaire(id: number, s: Partial<InsertSalaire>): Promise<Salaire | undefined>;
  deleteSalaire(id: number): Promise<void>;

  getSalaryConfigs(): Promise<SalaryConfig[]>;
  upsertSalaryConfig(config: InsertSalaryConfig): Promise<SalaryConfig>;

  getSalaryPayments(): Promise<SalaryPayment[]>;
  upsertSalaryPayment(data: InsertSalaryPayment): Promise<SalaryPayment>;

  getAttendance(): Promise<Attendance[]>;
  upsertAttendance(a: InsertAttendance): Promise<Attendance>;
  deleteAttendance(id: number): Promise<void>;

  getDailyNotes(): Promise<DailyNote[]>;
  createDailyNote(n: InsertDailyNote): Promise<DailyNote>;
  updateDailyNote(id: number, note: string): Promise<DailyNote | undefined>;
  deleteDailyNote(id: number): Promise<void>;

  getStickyNote(): Promise<string>;
  updateStickyNote(content: string): Promise<void>;

  getTransactionsByPrefix(prefix: string): Promise<Transaction[]>;
  getColisByPrefix(prefix: string): Promise<Colis[]>;
  getFacturesByPrefix(prefix: string): Promise<Facture[]>;
  getSalairesByPrefix(prefix: string): Promise<Salaire[]>;

  getJournalDepenses(): Promise<JournalDepense[]>;
  upsertJournalDepense(d: { date: string; montant: number; note: string }): Promise<JournalDepense>;

  createAuditEntry(action: string, performedBy: string, details: string, userAgent?: string): Promise<void>;
  getAuditLog(limit?: number): Promise<AuditLog[]>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(user: InsertUser): Promise<User> {
    const hashedPassword = await bcrypt.hash(user.password, 10);
    const [created] = await db.insert(users).values({ ...user, password: hashedPassword }).returning();
    return created;
  }

  async updatePassword(username: string, password: string): Promise<void> {
    const hashedPassword = await bcrypt.hash(password, 10);
    await db.update(users).set({ password: hashedPassword }).where(eq(users.username, username));
  }

  async verifyPassword(storedHash: string, plaintext: string): Promise<boolean> {
    if (storedHash.startsWith("$2")) {
      return bcrypt.compare(plaintext, storedHash);
    }
    return storedHash === plaintext;
  }

  async bulkCreateTransactions(txs: InsertTransaction[]): Promise<Transaction[]> {
    if (txs.length === 0) return [];
    return db.insert(transactions).values(txs).returning();
  }

  async bulkCreateColis(items: InsertColis[]): Promise<Colis[]> {
    if (items.length === 0) return [];
    return db.insert(colis).values(items).returning();
  }

  async restoreBackup(data: {
    transactions?: InsertTransaction[];
    colis?: InsertColis[];
    factures?: InsertFacture[];
    salaires?: InsertSalaire[];
    salaryConfig?: InsertSalaryConfig[];
    attendance?: InsertAttendance[];
    dailyNotes?: InsertDailyNote[];
  }): Promise<void> {
    if (data.transactions?.length) await db.insert(transactions).values(data.transactions);
    if (data.colis?.length) await db.insert(colis).values(data.colis);
    if (data.factures?.length) await db.insert(factures).values(data.factures);
    if (data.salaires?.length) await db.insert(salaires).values(data.salaires);
    if (data.salaryConfig?.length) await db.insert(salaryConfig).values(data.salaryConfig);
    if (data.attendance?.length) await db.insert(attendance).values(data.attendance);
    if (data.dailyNotes?.length) await db.insert(dailyNotes).values(data.dailyNotes);
  }

  async getTransactions(): Promise<Transaction[]> {
    return db.select().from(transactions).orderBy(desc(transactions.date), desc(transactions.id));
  }

  async createTransaction(tx: InsertTransaction): Promise<Transaction> {
    const [created] = await db.insert(transactions).values(tx).returning();
    return created;
  }

  async updateTransaction(id: number, tx: Partial<InsertTransaction>): Promise<Transaction | undefined> {
    const [updated] = await db.update(transactions).set(tx).where(eq(transactions.id, id)).returning();
    return updated;
  }

  async deleteTransaction(id: number): Promise<void> {
    await db.delete(transactions).where(eq(transactions.id, id));
  }

  async getBalance(): Promise<number> {
    const lastReset = await this.getLastReset();
    if (lastReset && lastReset.lastTxId > 0) {
      const [result] = await db.select({ total: sql<number>`COALESCE(SUM(${transactions.montant}), 0)` })
        .from(transactions)
        .where(sql`${transactions.id} > ${lastReset.lastTxId}`);
      return Number(result?.total || 0);
    }
    const [result] = await db.select({ total: sql<number>`COALESCE(SUM(${transactions.montant}), 0)` }).from(transactions);
    return Number(result?.total || 0);
  }

  async getLastReset(): Promise<CaisseReset | undefined> {
    const [reset] = await db.select().from(caisseResets).orderBy(desc(caisseResets.resetDate)).limit(1);
    return reset;
  }

  async createReset(reset: InsertCaisseReset): Promise<CaisseReset> {
    const [created] = await db.insert(caisseResets).values(reset).returning();
    return created;
  }

  async getAllColis(): Promise<Colis[]> {
    return db.select().from(colis).orderBy(desc(colis.date), desc(colis.id));
  }

  async createColis(c: InsertColis): Promise<Colis> {
    const [created] = await db.insert(colis).values(c).returning();
    return created;
  }

  async updateColis(id: number, c: Partial<InsertColis>): Promise<Colis | undefined> {
    const [updated] = await db.update(colis).set(c).where(eq(colis.id, id)).returning();
    return updated;
  }

  async updateColisEtat(id: number, etat: string, recupere: boolean): Promise<void> {
    await db.update(colis).set({ etat, recupere }).where(eq(colis.id, id));
  }

  async deleteColis(id: number): Promise<void> {
    await db.delete(colis).where(eq(colis.id, id));
  }

  async getColisEncaissements(): Promise<ColisEncaissement[]> {
    return db.select().from(colisEncaissements).orderBy(desc(colisEncaissements.date), desc(colisEncaissements.id));
  }

  async createColisEncaissement(e: InsertColisEncaissement): Promise<ColisEncaissement> {
    const [created] = await db.insert(colisEncaissements).values(e).returning();
    return created;
  }

  async getAllFactures(): Promise<Facture[]> {
    return db.select().from(factures).orderBy(desc(factures.dateFact), desc(factures.id));
  }

  async createFacture(f: InsertFacture): Promise<Facture> {
    const [created] = await db.insert(factures).values(f).returning();
    return created;
  }

  async updateFacture(id: number, f: Partial<InsertFacture>): Promise<Facture | undefined> {
    const [updated] = await db.update(factures).set(f).where(eq(factures.id, id)).returning();
    return updated;
  }

  async deleteFacture(id: number): Promise<void> {
    await db.delete(factures).where(eq(factures.id, id));
  }

  async getAllSalaires(): Promise<Salaire[]> {
    return db.select().from(salaires).orderBy(desc(salaires.date), desc(salaires.id));
  }

  async createSalaire(s: InsertSalaire): Promise<Salaire> {
    const [created] = await db.insert(salaires).values(s).returning();
    return created;
  }

  async updateSalaire(id: number, s: Partial<InsertSalaire>): Promise<Salaire | undefined> {
    const [updated] = await db.update(salaires).set(s).where(eq(salaires.id, id)).returning();
    return updated;
  }

  async deleteSalaire(id: number): Promise<void> {
    await db.delete(salaires).where(eq(salaires.id, id));
  }

  async getSalaryConfigs(): Promise<SalaryConfig[]> {
    return db.select().from(salaryConfig);
  }

  async upsertSalaryConfig(config: InsertSalaryConfig): Promise<SalaryConfig> {
    const existing = await db.select().from(salaryConfig).where(eq(salaryConfig.employe, config.employe));
    if (existing.length > 0) {
      const [updated] = await db.update(salaryConfig).set({ salaireMensuel: config.salaireMensuel }).where(eq(salaryConfig.employe, config.employe)).returning();
      return updated;
    }
    const [created] = await db.insert(salaryConfig).values(config).returning();
    return created;
  }

  async getSalaryPayments(): Promise<SalaryPayment[]> {
    return db.select().from(salaryPayments).orderBy(desc(salaryPayments.mois));
  }

  async upsertSalaryPayment(data: InsertSalaryPayment): Promise<SalaryPayment> {
    const existing = await db.select().from(salaryPayments).where(
      and(eq(salaryPayments.employe, data.employe), eq(salaryPayments.mois, data.mois))
    );
    if (existing.length > 0) {
      const [updated] = await db.update(salaryPayments)
        .set({ vire: data.vire, dateVirement: data.dateVirement ?? null })
        .where(eq(salaryPayments.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(salaryPayments).values(data).returning();
    return created;
  }

  async getAttendance(): Promise<Attendance[]> {
    return db.select().from(attendance).orderBy(desc(attendance.date), desc(attendance.id));
  }

  async upsertAttendance(a: InsertAttendance): Promise<Attendance> {
    const status = a.status || "Présent";
    const present = status === "Présent";
    const existing = await db.select().from(attendance).where(and(eq(attendance.date, a.date), eq(attendance.employe, a.employe)));
    if (existing.length > 0) {
      const [updated] = await db.update(attendance).set({ present, status, note: a.note }).where(eq(attendance.id, existing[0].id)).returning();
      return updated;
    }
    const [created] = await db.insert(attendance).values({ ...a, present, status }).returning();
    return created;
  }

  async deleteAttendance(id: number): Promise<void> {
    await db.delete(attendance).where(eq(attendance.id, id));
  }

  async getDailyNotes(): Promise<DailyNote[]> {
    return db.select().from(dailyNotes).orderBy(desc(dailyNotes.date), desc(dailyNotes.id));
  }

  async createDailyNote(n: InsertDailyNote): Promise<DailyNote> {
    const [created] = await db.insert(dailyNotes).values(n).returning();
    return created;
  }

  async updateDailyNote(id: number, note: string): Promise<DailyNote | undefined> {
    const [updated] = await db.update(dailyNotes).set({ note }).where(eq(dailyNotes.id, id)).returning();
    return updated;
  }

  async deleteDailyNote(id: number): Promise<void> {
    await db.delete(dailyNotes).where(eq(dailyNotes.id, id));
  }

  async getStickyNote(): Promise<string> {
    const [note] = await db.select().from(stickyNotes).limit(1);
    return note?.content || "";
  }

  async updateStickyNote(content: string): Promise<void> {
    const [existing] = await db.select().from(stickyNotes).limit(1);
    if (existing) {
      await db.update(stickyNotes).set({ content }).where(eq(stickyNotes.id, existing.id));
    } else {
      await db.insert(stickyNotes).values({ content });
    }
  }

  async getTransactionsByPrefix(prefix: string): Promise<Transaction[]> {
    return db.select().from(transactions).where(like(transactions.date, `${prefix}%`)).orderBy(desc(transactions.date), desc(transactions.id));
  }

  async getColisByPrefix(prefix: string): Promise<Colis[]> {
    return db.select().from(colis).where(like(colis.date, `${prefix}%`)).orderBy(desc(colis.date), desc(colis.id));
  }

  async getFacturesByPrefix(prefix: string): Promise<Facture[]> {
    return db.select().from(factures).where(like(factures.dateFact, `${prefix}%`)).orderBy(desc(factures.dateFact), desc(factures.id));
  }

  async getSalairesByPrefix(prefix: string): Promise<Salaire[]> {
    return db.select().from(salaires).where(like(salaires.date, `${prefix}%`)).orderBy(desc(salaires.date), desc(salaires.id));
  }

  async getJournalDepenses(): Promise<JournalDepense[]> {
    return db.select().from(journalDepenses).orderBy(desc(journalDepenses.date));
  }

  async upsertJournalDepense(d: { date: string; montant: number; note: string }): Promise<JournalDepense> {
    const existing = await db.select().from(journalDepenses).where(eq(journalDepenses.date, d.date));
    if (existing.length > 0) {
      const [updated] = await db.update(journalDepenses)
        .set({ montant: d.montant, note: d.note })
        .where(eq(journalDepenses.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(journalDepenses).values(d).returning();
    return created;
  }

  async createAuditEntry(action: string, performedBy: string, details: string, userAgent?: string): Promise<void> {
    await db.insert(auditLog).values({ action, performedBy, details, userAgent: userAgent || null });
  }

  async getAuditLog(limit = 100): Promise<AuditLog[]> {
    return db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(limit);
  }
}

export const storage = new DatabaseStorage();
