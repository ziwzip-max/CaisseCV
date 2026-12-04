import { queryClient } from "@/lib/queryClient";

// Saisies de caisse faites sans réseau : gardées dans le navigateur puis renvoyées.
// Chaque saisie porte un clientRef ; le serveur ignore un second envoi du même clientRef,
// donc renvoyer après une coupure ne crée jamais de doublon.
export interface PendingTx {
  clientRef: string;
  date: string;
  type: "Services" | "Ventes" | "Sortie";
  description: string;
  montant: number; // millimes, toujours positif
  savedAt: string;
}

const KEY = "caisse.saisies-en-attente";
const EVENT = "caisse:queue";

export function readQueue(): PendingTx[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}

function writeQueue(q: PendingTx[]) {
  try { localStorage.setItem(KEY, JSON.stringify(q)); } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function onQueueChange(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export function newClientRef(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function post(tx: PendingTx): Promise<Response> {
  const { savedAt: _, ...body } = tx;
  return fetch("/api/transactions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });
}

/** Envoie la saisie ; sans réseau elle est mise en attente. Renvoie "sent" | "queued", ou lève une erreur si le serveur la refuse. */
export async function sendOrQueue(tx: PendingTx): Promise<"sent" | "queued"> {
  let res: Response;
  try {
    res = await post(tx);
  } catch {
    writeQueue([...readQueue(), tx]);
    return "queued";
  }
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || `Erreur ${res.status}`);
  return "sent";
}

let flushing = false;
/** Renvoie les saisies en attente, dans l'ordre. S'arrête à la première coupure réseau. */
export async function flushQueue(): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const tx of readQueue()) {
      let res: Response;
      try { res = await post(tx); } catch { break; }
      // Session expirée ou serveur en panne : on garde la saisie et on réessaiera plus tard
      if (res.status === 401 || res.status >= 500) break;
      // Envoyée, ou refusée définitivement (4xx) : on la retire pour ne pas bloquer la file
      writeQueue(readQueue().filter(q => q.clientRef !== tx.clientRef));
      if (res.ok) sent++;
      else console.warn("Saisie hors ligne refusée", tx, res.status);
    }
  } finally {
    flushing = false;
  }
  if (sent) {
    queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
    queryClient.invalidateQueries({ queryKey: ["/api/caisse/balance"] });
    queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
  }
  return sent;
}
