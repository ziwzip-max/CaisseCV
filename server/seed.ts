import { randomBytes } from "crypto";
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

export async function seedDatabase() {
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
