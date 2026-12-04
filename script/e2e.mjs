// Tests API de bout en bout. À lancer sur une base JETABLE (la restauration remplace les données) :
// BASE_URL=http://localhost:5000 ADMIN_PASSWORD=… EMPLOYE_PASSWORD=… node script/e2e.mjs
import assert from "node:assert/strict";
const BASE = process.env.BASE_URL || "http://localhost:5000";
let fails = 0;
const ok = (name, fn) => fn().then(() => console.log("OK  ", name)).catch(e => { fails++; console.log("FAIL", name, "-", e.message); });

async function login(username, password) {
  const r = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
  return { status: r.status, cookie: (r.headers.get("set-cookie") || "").split(";")[0] };
}
const api = (cookie) => async (method, path, body) => {
  const r = await fetch(BASE + path, { method, headers: { cookie, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json };
};
const wsOpens = (cookie) => new Promise((resolve) => {
  const ws = new WebSocket(BASE.replace("http", "ws") + "/ws", cookie ? { headers: { cookie } } : undefined);
  ws.onopen = () => { ws.close(); resolve(true); };
  ws.onerror = () => resolve(false);
});

const adminLogin = await login("admin", process.env.ADMIN_PASSWORD);
const empLogin = await login("abdessalem", process.env.EMPLOYE_PASSWORD);
const A = api(adminLogin.cookie), E = api(empLogin.cookie);

await ok("connexions admin et employé", async () => { assert.equal(adminLogin.status, 200); assert.equal(empLogin.status, 200); });
await ok("WebSocket refusé sans session", async () => assert.equal(await wsOpens(null), false));
await ok("WebSocket accepté avec session", async () => assert.equal(await wsOpens(adminLogin.cookie), true));

await ok("createdBy imposé par la session", async () => {
  const r = await E("POST", "/api/transactions", { date: "2026-12-04", type: "Ventes", description: "Ventes", montant: 7000, createdBy: "admin" });
  assert.equal(r.status, 200); assert.equal(r.json.createdBy, "abdessalem");
});
await ok("PUT avec champ invalide refusé (400)", async () => {
  const r = await A("PUT", "/api/transactions/1", { montant: "beaucoup" });
  assert.equal(r.status, 400);
});
await ok("id non numérique refusé (400)", async () => assert.equal((await A("DELETE", "/api/attendance/abc")).status, 400));
await ok("état de colis inconnu refusé (400)", async () => assert.equal((await E("PATCH", "/api/colis/1/etat", { etat: "Volé" })).status, 400));
await ok("stats : mois invalide refusé (400)", async () => assert.equal((await A("GET", "/api/stats/12/2026")).status, 400));

await ok("colis livré en retard bien encaissé", async () => {
  // solde initial : on vide tout ce qui est déjà livré
  await A("POST", "/api/colis-encaissements", { date: "2026-12-04", moisLabel: "init" });
  const a = (await A("POST", "/api/colis", { date: "2026-12-01", designation: "A (livré tard)", prix: 40000, etat: "En cours", recupere: false })).json;
  const b = (await A("POST", "/api/colis", { date: "2026-12-02", designation: "B", prix: 25500, etat: "En cours", recupere: false })).json;
  await A("PATCH", `/api/colis/${b.id}/etat`, { etat: "Livré" });
  const e1 = await A("POST", "/api/colis-encaissements", { date: "2026-12-04", moisLabel: "Décembre 2026" });
  assert.equal(e1.json.montant, 25500);
  await A("PATCH", `/api/colis/${a.id}/etat`, { etat: "Livré" }); // A a un id plus petit que B
  const e2 = await A("POST", "/api/colis-encaissements", { date: "2026-12-05", moisLabel: "Décembre 2026" });
  assert.equal(e2.status, 200, "A aurait été ignoré avec l'ancien suivi par id");
  assert.equal(e2.json.montant, 40000);
  assert.equal((await A("POST", "/api/colis-encaissements", { date: "2026-12-05", moisLabel: "x" })).status, 409);
});

await ok("clôture : écart > 2 DT sans commentaire refusé", async () => {
  const before = (await A("GET", "/api/caisse/balance")).json;
  const r = await A("POST", "/api/caisse/reset", { especesComptees: before + 5000 });
  assert.equal(r.status, 400);
  assert.ok(before > 0, "le solde doit être positif ici");
});
await ok("clôture : solde à 0, écart et solde d'avant enregistrés", async () => {
  const before = (await A("GET", "/api/caisse/balance")).json;
  const r = await A("POST", "/api/caisse/reset", { especesComptees: before - 1500 });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.soldeTheorique, before);
  assert.equal(r.json.especesComptees, before - 1500);
  assert.equal((await A("GET", "/api/caisse/balance")).json, 0);
  const audit = (await A("GET", "/api/audit-log")).json.find(x => x.action === "caisse_reset");
  assert.equal(JSON.parse(audit.details).ecart, -1500);
  assert.equal((await A("GET", "/api/caisse/clotures")).json[0].id, r.json.id);
  assert.equal((await E("GET", "/api/caisse/clotures")).status, 403);
});

await ok("sortie de caisse : déduite du solde, motif obligatoire, comptée en dépense", async () => {
  const before = (await A("GET", "/api/caisse/balance")).json;
  assert.equal((await E("POST", "/api/transactions", { date: "2026-12-04", type: "Sortie", montant: 3000 })).status, 400);
  const t = (await E("POST", "/api/transactions", { date: "2026-12-04", type: "Sortie", description: "achat ramettes", montant: 3000 })).json;
  assert.equal(t.montant, -3000);
  assert.equal((await A("GET", "/api/caisse/balance")).json, before - 3000);
  const st = (await A("GET", "/api/stats/11/2026")).json;
  assert.ok(st.totalSorties >= 3000 && st.totalDepenses >= st.totalSorties);
});

await ok("saisie hors ligne renvoyée deux fois : enregistrée une fois", async () => {
  const body = { date: "2026-12-04", type: "Ventes", montant: 4500, clientRef: "test-ref-0001" };
  const before = (await A("GET", "/api/caisse/balance")).json;
  const a = (await E("POST", "/api/transactions", body)).json;
  const b = (await E("POST", "/api/transactions", body)).json;
  assert.equal(a.id, b.id);
  assert.equal((await A("GET", "/api/caisse/balance")).json, before + 4500);
});

await ok("employé : annule sa saisie récente, pas celle de l'admin", async () => {
  const mine = (await E("POST", "/api/transactions", { date: "2026-12-04", type: "Services", montant: 1000 })).json;
  const admins = (await A("POST", "/api/transactions", { date: "2026-12-04", type: "Services", montant: 1000 })).json;
  assert.equal((await E("DELETE", `/api/transactions/${admins.id}`)).status, 403);
  assert.equal((await E("DELETE", `/api/transactions/${mine.id}`)).status, 200);
  assert.equal((await A("DELETE", `/api/transactions/${admins.id}`)).status, 200);
});

await ok("employés : création par l'admin, présences remplies pour le nouveau", async () => {
  assert.equal((await E("POST", "/api/employees", { username: "intrus", password: "123456" })).status, 403);
  const name = `emp${Date.now() % 100000}`;
  const r = await A("POST", "/api/employees", { username: name.toUpperCase(), password: "emp-pass" });
  assert.equal(r.status, 200, JSON.stringify(r.json)); assert.equal(r.json.username, name);
  assert.equal((await A("POST", "/api/employees", { username: name, password: "emp-pass" })).status, 409);
  assert.ok((await E("GET", "/api/employees")).json.some(e => e.username === name));
  const att = (await A("GET", "/api/attendance")).json;
  assert.ok(att.some(a => a.employe === name));
  assert.equal((await login(name, "emp-pass")).status, 200);
});

await ok("sauvegardes automatiques : liste et téléchargement", async () => {
  const list = (await A("GET", "/api/auto-backups")).json;
  assert.ok(list.files.length >= 1);
  const r = await fetch(`${BASE}/api/auto-backups/${list.files[0].name}`, { headers: { cookie: adminLogin.cookie } });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).moneyUnit, "millimes");
  assert.equal((await A("GET", "/api/auto-backups/..%2F..%2Fetc%2Fpasswd")).status, 400);
  assert.equal((await E("GET", "/api/auto-backups")).status, 403);
});

await ok("sauvegarde puis restauration : ni doublon ni solde gonflé", async () => {
  await E("POST", "/api/transactions", { date: "2026-12-04", type: "Services", description: "Services", montant: 12, createdBy: "" });
  const backup = (await A("GET", "/api/backup")).json;
  assert.equal(backup.version, "3.0");
  assert.equal(backup.moneyUnit, "millimes");
  for (const k of ["colisEncaissements", "journalDepenses", "caisseResets", "salaryPayments", "stickyNotes"]) assert.ok(Array.isArray(backup[k]), k);
  const balance = (await A("GET", "/api/caisse/balance")).json;
  await A("POST", "/api/transactions", { date: "2026-12-04", type: "Ventes", description: "après sauvegarde", montant: 999, createdBy: "" });
  const r = await A("POST", "/api/restore", backup);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal((await A("GET", "/api/transactions")).json.length, backup.transactions.length);
  assert.equal((await A("GET", "/api/colis")).json.length, backup.colis.length);
  assert.equal((await A("GET", "/api/caisse/balance")).json, balance);
  // la séquence repart après le plus grand id restauré
  const t = (await A("POST", "/api/transactions", { date: "2026-12-04", type: "Ventes", description: "Ventes", montant: 1, createdBy: "" })).json;
  assert.ok(t.id > Math.max(...backup.transactions.map(x => x.id)));
});

await ok("restauration d'un ancien format (snake_case, sans ids)", async () => {
  const r = await A("POST", "/api/restore", { transactions: [{ date: "2026-01-02", type: "Ventes", montant: 5, created_by: "x" }] });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const txs = (await A("GET", "/api/transactions")).json;
  assert.equal(txs.length, 1); assert.equal(txs[0].createdBy, "x");
  assert.equal(txs[0].montant, 5000, "dinars d'une ancienne sauvegarde convertis en millimes");
});

if (process.env.OLD_BACKUP) {
  await ok("restauration d'une vraie sauvegarde v1.0 (dinars)", async () => {
    const { readFileSync } = await import("node:fs");
    const old = JSON.parse(readFileSync(process.env.OLD_BACKUP, "utf8"));
    const r = await A("POST", "/api/restore", old);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const txs = (await A("GET", "/api/transactions")).json;
    assert.deepEqual(txs.map(t => t.montant).sort(), old.transactions.map(t => t.montant * 1000).sort());
    const colis = (await A("GET", "/api/colis")).json;
    assert.deepEqual(colis.map(c => c.prix).sort(), old.colis.map(c => c.prix * 1000).sort());
    // une saisie faite après la restauration doit compter dans le solde
    const before = (await A("GET", "/api/caisse/balance")).json;
    await A("POST", "/api/transactions", { date: "2026-12-04", type: "Ventes", montant: 12500 });
    assert.equal((await A("GET", "/api/caisse/balance")).json, before + 12500);
  });
}

await ok("présences : deux lectures ne créent pas de doublons", async () => {
  const n1 = (await A("GET", "/api/attendance")).json.length;
  const n2 = (await A("GET", "/api/attendance")).json.length;
  assert.equal(n1, n2);
});
await ok("employé ne peut pas restaurer (403)", async () => assert.equal((await E("POST", "/api/restore", {})).status, 403));

console.log(fails ? `\n${fails} échec(s)` : "\nTout est OK");
process.exit(fails ? 1 : 0);
