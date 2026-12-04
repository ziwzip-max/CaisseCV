import { randomBytes } from "crypto";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { storage } from "./storage";

// Mot de passe initial : variable d'environnement, sinon aléatoire affiché une seule fois dans les logs.
function initialPassword(envVar: string, username: string): string {
  const fromEnv = process.env[envVar];
  if (fromEnv) return fromEnv;
  const generated = randomBytes(9).toString("base64url");
  console.log(`[seed] Mot de passe initial de "${username}" : ${generated} (définissez ${envVar} pour le choisir)`);
  return generated;
}

async function ensureUser(username: string, role: string, envVar: string) {
  const existing = await storage.getUserByUsername(username);
  if (!existing) {
    await storage.createUser({ username, password: initialPassword(envVar, username), role });
    console.log(`Seeded ${role} user`);
  } else if (!existing.password.startsWith("$2")) {
    await storage.updatePassword(username, existing.password);
    console.log(`Migrated ${username} password to bcrypt`);
  }
}

export const MONEY_COLUMNS: [string, string][] = [
  ["transactions", "montant"], ["colis", "prix"], ["colis_encaissements", "montant"], ["factures", "montant_ttc"],
  ["salaires", "montant"], ["journal_depenses", "montant"], ["salary_config", "salaire_mensuel"],
];

// Colonnes et tables ajoutées après la première version : une base existante est mise à niveau
// au démarrage, sans dépendre de « npm run db:push ».
async function migrateSchema() {
  await db.execute(sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS created_at timestamp`);
  await db.execute(sql`ALTER TABLE transactions ALTER COLUMN created_at SET DEFAULT now()`);
  await db.execute(sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS client_ref text`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS transactions_client_ref_unique ON transactions (client_ref)`);
  await db.execute(sql`ALTER TABLE caisse_resets ADD COLUMN IF NOT EXISTS solde_theorique integer`);
  await db.execute(sql`ALTER TABLE caisse_resets ADD COLUMN IF NOT EXISTS especes_comptees integer`);
  await db.execute(sql`ALTER TABLE caisse_resets ADD COLUMN IF NOT EXISTS commentaire text`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS app_meta (key text PRIMARY KEY, value text NOT NULL)`);
}

// Les montants étaient en dinars entiers ; ils passent en millimes (×1000), une seule fois.
async function migrateMoneyToMillimes() {
  await db.transaction(async (trx) => {
    const done = await trx.execute(sql`SELECT 1 FROM app_meta WHERE key = 'money_unit' AND value = 'millimes' FOR UPDATE`);
    if (done.rows.length) return;
    for (const [table, col] of MONEY_COLUMNS) {
      await trx.execute(sql.raw(`UPDATE ${table} SET ${col} = ${col} * 1000`));
    }
    await trx.execute(sql`INSERT INTO app_meta (key, value) VALUES ('money_unit', 'millimes') ON CONFLICT (key) DO UPDATE SET value = 'millimes'`);
    console.log("[migration] Montants convertis en millimes");
  });
}

// Ajoute colis.encaissement_id sur une base existante et reprend l'ancien suivi « par plus grand id ».
async function migrateColisEncaissement() {
  await db.execute(sql`ALTER TABLE colis ADD COLUMN IF NOT EXISTS encaissement_id integer`);
  await db.execute(sql`
    UPDATE colis SET encaissement_id = last.id
    FROM (SELECT id, last_colis_id FROM colis_encaissements ORDER BY id DESC LIMIT 1) AS last
    WHERE colis.etat = 'Livré' AND colis.id <= last.last_colis_id
      AND NOT EXISTS (SELECT 1 FROM colis WHERE encaissement_id IS NOT NULL)
  `);
}

export async function seedDatabase() {
  await migrateSchema();
  await migrateMoneyToMillimes();
  await migrateColisEncaissement();
  await ensureUser("admin", "administrateur", "ADMIN_PASSWORD");
  await ensureUser("abdessalem", "employe", "EMPLOYE_PASSWORD");

  // Données d'exemple seulement en développement : en production elles fausseraient le solde réel.
  if (process.env.NODE_ENV === "production") return;

  const txs = await storage.getTransactions();
  if (txs.length === 0) {
    const today = new Date();
    const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    const d1 = new Date(today);
    d1.setDate(d1.getDate() - 1);
    const d2 = new Date(today);
    d2.setDate(d2.getDate() - 2);
    const d3 = new Date(today);
    d3.setDate(d3.getDate() - 3);

    await storage.createTransaction({ date: fmt(today), type: "Services", description: "Services", montant: 10000, createdBy: "admin" });
    await storage.createTransaction({ date: fmt(today), type: "Ventes", description: "Ventes", montant: 15000, createdBy: "admin" });
    await storage.createTransaction({ date: fmt(d1), type: "Services", description: "Services", montant: 8000, createdBy: "abdessalem" });
    await storage.createTransaction({ date: fmt(d2), type: "Ventes", description: "Ventes", montant: 25000, createdBy: "admin" });
    await storage.createTransaction({ date: fmt(d3), type: "Services", description: "Services", montant: 5000, createdBy: "abdessalem" });
    console.log("Seeded sample transactions");

    await storage.createColis({ date: fmt(today), designation: "Cartouche encre HP", prix: 85000, etat: "En cours", recupere: false });
    await storage.createColis({ date: fmt(d1), designation: "Ramette papier A4", prix: 45000, etat: "Livré", recupere: false });
    await storage.createColis({ date: fmt(d2), designation: "Classeurs dossier", prix: 30000, etat: "Livré", recupere: false });
    await storage.createColis({ date: fmt(d3), designation: "Agrafeuse industrielle", prix: 120000, etat: "Annulé", recupere: false });
    console.log("Seeded sample colis");

    await storage.createFacture({ ref: "FA-2026-001", dateFact: fmt(d1), fournisseur: "Papeterie Centrale", matricule: "MAT001", montantTtc: 250000, datePaiement: fmt(today), note: "Fournitures bureau" });
    await storage.createFacture({ ref: "FA-2026-002", dateFact: fmt(d2), fournisseur: "Office Pro", matricule: "MAT002", montantTtc: 180000, datePaiement: fmt(d1), note: null });
    console.log("Seeded sample factures");

    await storage.createSalaire({ date: fmt(d1), motif: "Acompte semaine 1", montant: 200000, employe: "abdessalem" });
    await storage.createSalaire({ date: fmt(d3), motif: "Acompte semaine 2", montant: 150000, employe: "abdessalem" });
    console.log("Seeded sample salaires");
  }
}
