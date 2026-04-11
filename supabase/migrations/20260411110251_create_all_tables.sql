
/*
  # Create all application tables

  ## Summary
  Creates all required tables for the Registre de Caisse application:
  - users, transactions, caisse_resets, colis, colis_encaissements
  - factures, salaires, journal_depenses, salary_config, salary_payments
  - attendance, daily_notes, sticky_notes, audit_log

  All tables include proper indexes and constraints.
*/

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'employe'
);

CREATE TABLE IF NOT EXISTS caisse_resets (
  id SERIAL PRIMARY KEY,
  reset_date TIMESTAMP NOT NULL DEFAULT NOW(),
  reset_by TEXT NOT NULL,
  last_tx_id INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  montant INTEGER NOT NULL,
  created_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS colis (
  id SERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  designation TEXT NOT NULL,
  prix INTEGER NOT NULL,
  etat TEXT NOT NULL DEFAULT 'En cours',
  recupere BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS colis_encaissements (
  id SERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  montant INTEGER NOT NULL,
  nb_colis INTEGER NOT NULL,
  mois_label TEXT NOT NULL,
  last_colis_id INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS factures (
  id SERIAL PRIMARY KEY,
  ref TEXT NOT NULL,
  date_fact TEXT NOT NULL,
  fournisseur TEXT NOT NULL,
  matricule TEXT NOT NULL,
  montant_ttc INTEGER NOT NULL,
  date_paiement TEXT NOT NULL,
  note TEXT
);

CREATE TABLE IF NOT EXISTS salaires (
  id SERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  motif TEXT NOT NULL,
  montant INTEGER NOT NULL,
  employe TEXT NOT NULL DEFAULT 'abdessalem',
  saisie_par_employe BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS journal_depenses (
  id SERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  montant INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS salary_config (
  id SERIAL PRIMARY KEY,
  employe TEXT NOT NULL,
  salaire_mensuel INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS salary_payments (
  id SERIAL PRIMARY KEY,
  employe TEXT NOT NULL,
  mois TEXT NOT NULL,
  vire BOOLEAN NOT NULL DEFAULT false,
  date_virement TEXT
);

CREATE TABLE IF NOT EXISTS attendance (
  id SERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  employe TEXT NOT NULL,
  present BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'Présent',
  note TEXT
);

CREATE TABLE IF NOT EXISTS daily_notes (
  id SERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  note TEXT NOT NULL,
  created_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sticky_notes (
  id SERIAL PRIMARY KEY,
  content TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY,
  action TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  user_agent TEXT
);
