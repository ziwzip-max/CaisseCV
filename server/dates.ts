// Date du jour au format AAAA-MM-JJ dans le fuseau du serveur (TZ, Africa/Tunis par défaut).
export function todayLocal(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
