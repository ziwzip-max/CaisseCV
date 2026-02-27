import { storage } from "./storage";

export async function seedDatabase() {
  const adminExists = await storage.getUserByUsername("admin");
  if (!adminExists) {
    await storage.createUser({ username: "admin", password: "dietpi", role: "administrateur" });
    console.log("Seeded admin user");
  } else if (!adminExists.password.startsWith("$2")) {
    await storage.updatePassword("admin", adminExists.password);
    console.log("Migrated admin password to bcrypt");
  }

  const employeExists = await storage.getUserByUsername("abdessalem");
  if (!employeExists) {
    await storage.createUser({ username: "abdessalem", password: "youyou", role: "employe" });
    console.log("Seeded employe user");
  } else if (!employeExists.password.startsWith("$2")) {
    await storage.updatePassword("abdessalem", employeExists.password);
    console.log("Migrated employe password to bcrypt");
  }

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

    await storage.createTransaction({ date: fmt(today), type: "Services", description: "Services", montant: 10, createdBy: "admin" });
    await storage.createTransaction({ date: fmt(today), type: "Ventes", description: "Ventes", montant: 15, createdBy: "admin" });
    await storage.createTransaction({ date: fmt(d1), type: "Services", description: "Services", montant: 8, createdBy: "abdessalem" });
    await storage.createTransaction({ date: fmt(d2), type: "Ventes", description: "Ventes", montant: 25, createdBy: "admin" });
    await storage.createTransaction({ date: fmt(d3), type: "Services", description: "Services", montant: 5, createdBy: "abdessalem" });
    console.log("Seeded sample transactions");

    await storage.createColis({ date: fmt(today), designation: "Cartouche encre HP", prix: 85, etat: "En cours", recupere: false });
    await storage.createColis({ date: fmt(d1), designation: "Ramette papier A4", prix: 45, etat: "Livré", recupere: false });
    await storage.createColis({ date: fmt(d2), designation: "Classeurs dossier", prix: 30, etat: "Livré", recupere: false });
    await storage.createColis({ date: fmt(d3), designation: "Agrafeuse industrielle", prix: 120, etat: "Annulé", recupere: false });
    console.log("Seeded sample colis");

    await storage.createFacture({ ref: "FA-2026-001", dateFact: fmt(d1), fournisseur: "Papeterie Centrale", matricule: "MAT001", montantTtc: 250, datePaiement: fmt(today), note: "Fournitures bureau" });
    await storage.createFacture({ ref: "FA-2026-002", dateFact: fmt(d2), fournisseur: "Office Pro", matricule: "MAT002", montantTtc: 180, datePaiement: fmt(d1), note: null });
    console.log("Seeded sample factures");

    await storage.createSalaire({ date: fmt(d1), motif: "Acompte semaine 1", montant: 200, employe: "abdessalem" });
    await storage.createSalaire({ date: fmt(d3), motif: "Acompte semaine 2", montant: 150, employe: "abdessalem" });
    console.log("Seeded sample salaires");
  }
}
