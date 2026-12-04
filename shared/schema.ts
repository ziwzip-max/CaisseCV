import { pgTable, text, varchar, integer, serial, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull().default("employe"),
});

export const insertUserSchema = createInsertSchema(users).omit({ id: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const caisseResets = pgTable("caisse_resets", {
  id: serial("id").primaryKey(),
  resetDate: timestamp("reset_date").notNull().defaultNow(),
  resetBy: text("reset_by").notNull(),
  lastTxId: integer("last_tx_id").notNull().default(0),
  // Clôture de journée : solde calculé, espèces comptées et commentaire (null pour les anciennes remises à zéro)
  soldeTheorique: integer("solde_theorique"),
  especesComptees: integer("especes_comptees"),
  commentaire: text("commentaire"),
});

export const insertCaisseResetSchema = createInsertSchema(caisseResets).omit({ id: true });
export type InsertCaisseReset = z.infer<typeof insertCaisseResetSchema>;
export type CaisseReset = typeof caisseResets.$inferSelect;

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  date: text("date").notNull(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  montant: integer("montant").notNull(), // en millimes ; négatif pour une sortie de caisse
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  // Identifiant généré par le navigateur : une saisie hors ligne renvoyée deux fois n'est enregistrée qu'une fois
  clientRef: text("client_ref").unique(),
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({ id: true, createdAt: true });
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactions.$inferSelect;

export const colis = pgTable("colis", {
  id: serial("id").primaryKey(),
  date: text("date").notNull(),
  designation: text("designation").notNull(),
  prix: integer("prix").notNull(),
  etat: text("etat").notNull().default("En cours"),
  recupere: boolean("recupere").notNull().default(false),
  // null = livré mais pas encore encaissé ; sinon id de l'encaissement qui l'a couvert
  encaissementId: integer("encaissement_id"),
});

export const insertColisSchema = createInsertSchema(colis).omit({ id: true, encaissementId: true });
export type InsertColis = z.infer<typeof insertColisSchema>;
export type Colis = typeof colis.$inferSelect;

export const colisEncaissements = pgTable("colis_encaissements", {
  id: serial("id").primaryKey(),
  date: text("date").notNull(),
  montant: integer("montant").notNull(),
  nbColis: integer("nb_colis").notNull(),
  moisLabel: text("mois_label").notNull(),
  lastColisId: integer("last_colis_id").notNull().default(0),
});

export const insertColisEncaissementSchema = createInsertSchema(colisEncaissements).omit({ id: true });
export type InsertColisEncaissement = z.infer<typeof insertColisEncaissementSchema>;
export type ColisEncaissement = typeof colisEncaissements.$inferSelect;

export const factures = pgTable("factures", {
  id: serial("id").primaryKey(),
  ref: text("ref").notNull(),
  dateFact: text("date_fact").notNull(),
  fournisseur: text("fournisseur").notNull(),
  matricule: text("matricule").notNull(),
  montantTtc: integer("montant_ttc").notNull(),
  datePaiement: text("date_paiement").notNull(),
  note: text("note"),
});

export const insertFactureSchema = createInsertSchema(factures).omit({ id: true });
export type InsertFacture = z.infer<typeof insertFactureSchema>;
export type Facture = typeof factures.$inferSelect;

export const salaires = pgTable("salaires", {
  id: serial("id").primaryKey(),
  date: text("date").notNull(),
  motif: text("motif").notNull(),
  montant: integer("montant").notNull(),
  employe: text("employe").notNull().default("abdessalem"),
  saisieParEmploye: boolean("saisie_par_employe").notNull().default(false),
});

export const insertSalaireSchema = createInsertSchema(salaires).omit({ id: true });
export type InsertSalaire = z.infer<typeof insertSalaireSchema>;
export type Salaire = typeof salaires.$inferSelect;

export const journalDepenses = pgTable("journal_depenses", {
  id: serial("id").primaryKey(),
  date: text("date").notNull(),
  montant: integer("montant").notNull(),
  note: text("note").notNull().default(""),
});

export const insertJournalDepenseSchema = createInsertSchema(journalDepenses).omit({ id: true });
export type InsertJournalDepense = z.infer<typeof insertJournalDepenseSchema>;
export type JournalDepense = typeof journalDepenses.$inferSelect;

export const salaryConfig = pgTable("salary_config", {
  id: serial("id").primaryKey(),
  employe: text("employe").notNull(),
  salaireMensuel: integer("salaire_mensuel").notNull(),
});

export const insertSalaryConfigSchema = createInsertSchema(salaryConfig).omit({ id: true });
export type InsertSalaryConfig = z.infer<typeof insertSalaryConfigSchema>;
export type SalaryConfig = typeof salaryConfig.$inferSelect;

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

export const dailyNotes = pgTable("daily_notes", {
  id: serial("id").primaryKey(),
  date: text("date").notNull(),
  note: text("note").notNull(),
  createdBy: text("created_by").notNull(),
});

export const insertDailyNoteSchema = createInsertSchema(dailyNotes).omit({ id: true });
export type InsertDailyNote = z.infer<typeof insertDailyNoteSchema>;
export type DailyNote = typeof dailyNotes.$inferSelect;

export const stickyNotes = pgTable("sticky_notes", {
  id: serial("id").primaryKey(),
  content: text("content").notNull().default(""),
});

export type StickyNote = typeof stickyNotes.$inferSelect;

export const salaryPayments = pgTable("salary_payments", {
  id: serial("id").primaryKey(),
  employe: text("employe").notNull(),
  mois: text("mois").notNull(),
  vire: boolean("vire").notNull().default(false),
  dateVirement: text("date_virement"),
});

export const insertSalaryPaymentSchema = createInsertSchema(salaryPayments).omit({ id: true });
export type InsertSalaryPayment = z.infer<typeof insertSalaryPaymentSchema>;
export type SalaryPayment = typeof salaryPayments.$inferSelect;

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  action: text("action").notNull(),
  performedBy: text("performed_by").notNull(),
  details: text("details").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  userAgent: text("user_agent"),
});

export const insertAuditLogSchema = createInsertSchema(auditLog).omit({ id: true, createdAt: true });
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLog.$inferSelect;

// Réglages internes (ex. unité des montants après migration en millimes)
export const appMeta = pgTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
