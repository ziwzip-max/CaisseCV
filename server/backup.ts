import { promises as fs } from "fs";
import path from "path";
import { db } from "./db";
import { BACKUP_TABLES } from "./storage";
import { todayLocal } from "./dates";

export const BACKUP_VERSION = "3.0";

// Contenu complet d'une sauvegarde : toutes les tables métier, avec leurs ids. Montants en millimes.
export async function buildBackup() {
  const entries = await Promise.all(
    Object.entries(BACKUP_TABLES).map(async ([key, table]) => [key, await db.select().from(table)] as const)
  );
  return {
    exportDate: new Date().toISOString(),
    version: BACKUP_VERSION,
    moneyUnit: "millimes",
    summary: Object.fromEntries(entries.map(([k, rows]) => [k, rows.length])),
    ...Object.fromEntries(entries),
  };
}

// shortcut: fichiers sur le disque du serveur ; sur un hébergement au disque éphémère (Replit Deploy,
// Vercel), pointer BACKUP_DIR vers un volume persistant ou passer à un stockage externe.
export const BACKUP_DIR = path.resolve(process.env.BACKUP_DIR || "backups");
const KEEP = 30;
export const BACKUP_FILE = /^backup_registre_\d{4}-\d{2}-\d{2}\.json$/;

export async function listAutoBackups() {
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const names = (await fs.readdir(BACKUP_DIR)).filter(n => BACKUP_FILE.test(n)).sort().reverse();
  return Promise.all(names.map(async (name) => ({ name, size: (await fs.stat(path.join(BACKUP_DIR, name))).size })));
}

export async function runDailyBackup() {
  const name = `backup_registre_${todayLocal()}.json`;
  const file = path.join(BACKUP_DIR, name);
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  try {
    await fs.access(file);
    return; // déjà faite aujourd'hui
  } catch {}
  await fs.writeFile(file + ".tmp", JSON.stringify(await buildBackup()));
  await fs.rename(file + ".tmp", file);
  const old = (await listAutoBackups()).slice(KEEP);
  await Promise.all(old.map(b => fs.unlink(path.join(BACKUP_DIR, b.name))));
  console.log(`[backup] ${name} écrit dans ${BACKUP_DIR}`);
}

export function startAutoBackup() {
  const run = () => runDailyBackup().catch(err => console.error("[backup] échec :", err));
  run();
  setInterval(run, 60 * 60 * 1000).unref();
}
