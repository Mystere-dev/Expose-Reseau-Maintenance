import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  DashboardSummary,
  Equipment,
  EquipmentInput,
  Intervention,
  InterventionInput,
  MaintenanceStatus,
  PlannedMaintenance,
  PlannedMaintenanceInput,
  Technician,
  TechnicianInput,
} from './types';

const SCHEMA_VERSION = 5;

export async function initializeDatabase(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  let version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))
    ?.user_version ?? 0;
  if (version > SCHEMA_VERSION) {
    throw new Error(`Database schema ${version} is newer than supported schema ${SCHEMA_VERSION}.`);
  }

  if (version < 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS equipements (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nom TEXT NOT NULL,
          type TEXT NOT NULL,
          localisation TEXT NOT NULL,
          date_installation TEXT NOT NULL,
          ip TEXT,
          latitude REAL,
          longitude REAL,
          statut TEXT NOT NULL DEFAULT 'Actif'
            CHECK (statut IN ('Actif', 'En panne', 'En maintenance', 'Retiré')),
          active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          CHECK ((latitude IS NULL AND longitude IS NULL) OR
                 (latitude IS NOT NULL AND longitude IS NOT NULL
                  AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
        );

        CREATE TABLE IF NOT EXISTS techniciens (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nom TEXT NOT NULL,
          specialite TEXT NOT NULL,
          telephone TEXT,
          contact_source_id TEXT,
          active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS interventions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          equipement_id INTEGER NOT NULL REFERENCES equipements(id) ON DELETE RESTRICT,
          date TEXT NOT NULL,
          description TEXT NOT NULL,
          technicien_id INTEGER NOT NULL REFERENCES techniciens(id) ON DELETE RESTRICT,
          photo_avant_path TEXT,
          photo_apres_path TEXT,
          audio_path TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS maintenance_planifiee (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          equipement_id INTEGER NOT NULL REFERENCES equipements(id) ON DELETE RESTRICT,
          date TEXT NOT NULL,
          type TEXT NOT NULL CHECK (type IN ('Préventive', 'Curative')),
          commentaire TEXT NOT NULL DEFAULT '',
          statut TEXT NOT NULL DEFAULT 'Planifiée'
            CHECK (statut IN ('Planifiée', 'Réalisée', 'Annulée')),
          notification_id TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_equipements_active_nom
          ON equipements(active, nom);
        CREATE INDEX IF NOT EXISTS idx_interventions_equipement_date
          ON interventions(equipement_id, date DESC);
        CREATE INDEX IF NOT EXISTS idx_maintenance_date_statut
          ON maintenance_planifiee(date, statut);
        PRAGMA user_version = 1;
      `);
    });
    version = 1;
  }

  if (version < 2) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        ALTER TABLE maintenance_planifiee
          ADD COLUMN heure TEXT NOT NULL DEFAULT '09:00';
        PRAGMA user_version = 2;
      `);
    });
    version = 2;
  }

  if (version < 3) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TRIGGER IF NOT EXISTS validate_equipment_coordinates_insert
        BEFORE INSERT ON equipements
        WHEN NOT (
          (NEW.latitude IS NULL AND NEW.longitude IS NULL) OR
          (NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL
           AND NEW.latitude BETWEEN -90 AND 90 AND NEW.longitude BETWEEN -180 AND 180)
        )
        BEGIN
          SELECT RAISE(ABORT, 'Invalid equipment coordinates');
        END;

        CREATE TRIGGER IF NOT EXISTS validate_equipment_coordinates_update
        BEFORE UPDATE OF latitude, longitude ON equipements
        WHEN NOT (
          (NEW.latitude IS NULL AND NEW.longitude IS NULL) OR
          (NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL
           AND NEW.latitude BETWEEN -90 AND 90 AND NEW.longitude BETWEEN -180 AND 180)
        )
        BEGIN
          SELECT RAISE(ABORT, 'Invalid equipment coordinates');
        END;

        PRAGMA user_version = 3;
      `);
    });
  }

  if (version < 4) {
    await db.withTransactionAsync(async () => {
      const columns = await db.getAllAsync<{ name: string }>(
        'PRAGMA table_info(interventions)'
      );
      if (!columns.some((column) => column.name === 'type')) {
        await db.execAsync(`
          ALTER TABLE interventions
            ADD COLUMN type TEXT NOT NULL DEFAULT 'Curative'
            CHECK (type IN ('Préventive', 'Curative'));
        `);
      }
      await db.execAsync('PRAGMA user_version = 4;');
    });
  }

  if (version < 5) {
    await db.withTransactionAsync(async () => {
      const columns = await db.getAllAsync<{ name: string }>(
        'PRAGMA table_info(maintenance_planifiee)'
      );
      if (!columns.some((column) => column.name === 'technicien_id')) {
        await db.execAsync(`
          ALTER TABLE maintenance_planifiee
            ADD COLUMN technicien_id INTEGER
            REFERENCES techniciens(id) ON DELETE RESTRICT;
        `);
      }
      await db.execAsync('PRAGMA user_version = 5;');
    });
  }

  const foreignKeys = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
  if (foreignKeys?.foreign_keys !== 1) {
    throw new Error('SQLite foreign key enforcement could not be enabled.');
  }
}

function required(value: string, label: string) {
  const normalized = value.trim();
  if (!normalized) {
    throw new Error(`${label} est obligatoire.`);
  }
  return normalized;
}

function requiredDate(value: string, label: string) {
  const date = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) {
    throw new Error(`${label} doit respecter le format AAAA-MM-JJ.`);
  }
  const parsed = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (
    parsed.getUTCFullYear() !== Number(match[1]) ||
    parsed.getUTCMonth() !== Number(match[2]) - 1 ||
    parsed.getUTCDate() !== Number(match[3])
  ) {
    throw new Error(`${label} n'est pas une date valide.`);
  }
  return date;
}

function requiredTime(value: string) {
  const time = value.trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new Error("L'heure doit respecter le format HH:MM.");
  }
  return time;
}

function requiredId(value: number, label: string) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label} est invalide.`);
  }
  return value;
}

function validateCoordinates(latitude?: number | null, longitude?: number | null) {
  if ((latitude == null) !== (longitude == null)) {
    throw new Error('La latitude et la longitude doivent être renseignées ensemble.');
  }
  if (
    latitude != null &&
    longitude != null &&
    (!Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180)
  ) {
    throw new Error('Les coordonnées géographiques sont invalides.');
  }
}

export async function getDashboardSummary(db: SQLiteDatabase): Promise<DashboardSummary> {
  const summary = await db.getFirstAsync<DashboardSummary>(`
    SELECT
      (SELECT COUNT(*) FROM equipements WHERE active = 1) AS equipmentCount,
      (SELECT COUNT(*) FROM equipements WHERE active = 1 AND statut = 'Actif') AS activeEquipmentCount,
      (SELECT COUNT(*) FROM techniciens WHERE active = 1) AS technicianCount,
      (SELECT COUNT(*) FROM maintenance_planifiee
        WHERE statut = 'Planifiée' AND date >= date('now')) AS upcomingMaintenanceCount,
      (SELECT COUNT(*) FROM maintenance_planifiee
        WHERE statut = 'Planifiée' AND date < date('now')) AS overdueMaintenanceCount,
      (SELECT COUNT(*) FROM interventions) AS interventionCount
  `);
  if (!summary) {
    throw new Error('Impossible de lire le résumé du parc.');
  }
  return summary;
}

export async function listEquipments(db: SQLiteDatabase, search = ''): Promise<Equipment[]> {
  const term = `%${search.trim()}%`;
  return db.getAllAsync<Equipment>(
    `SELECT * FROM equipements
     WHERE active = 1 AND (nom LIKE ? OR type LIKE ? OR localisation LIKE ?)
     ORDER BY nom COLLATE NOCASE`,
    term,
    term,
    term
  );
}

export async function createEquipment(db: SQLiteDatabase, input: EquipmentInput) {
  validateCoordinates(input.latitude, input.longitude);
  const result = await db.runAsync(
    `INSERT INTO equipements
      (nom, type, localisation, date_installation, ip, latitude, longitude, statut)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    required(input.nom, 'Le nom'),
    required(input.type, 'Le type'),
    required(input.localisation, 'La localisation'),
    requiredDate(input.date_installation, "La date d'installation"),
    input.ip?.trim() || null,
    input.latitude ?? null,
    input.longitude ?? null,
    input.statut ?? 'Actif'
  );
  return result.lastInsertRowId;
}

export async function updateEquipment(db: SQLiteDatabase, id: number, input: EquipmentInput) {
  validateCoordinates(input.latitude, input.longitude);
  const result = await db.runAsync(
    `UPDATE equipements
     SET nom = ?, type = ?, localisation = ?, date_installation = ?, ip = ?,
         latitude = ?, longitude = ?, statut = ?, updated_at = datetime('now')
     WHERE id = ? AND active = 1`,
    required(input.nom, 'Le nom'),
    required(input.type, 'Le type'),
    required(input.localisation, 'La localisation'),
    requiredDate(input.date_installation, "La date d'installation"),
    input.ip?.trim() || null,
    input.latitude ?? null,
    input.longitude ?? null,
    input.statut ?? 'Actif',
    id
  );
  if (!result.changes) {
    throw new Error("L'équipement n'existe plus ou est désactivé.");
  }
}

export async function deactivateEquipment(db: SQLiteDatabase, id: number) {
  await db.runAsync(
    `UPDATE equipements SET active = 0, statut = 'Retiré', updated_at = datetime('now')
     WHERE id = ?`,
    id
  );
}

export async function listTechnicians(db: SQLiteDatabase, search = ''): Promise<Technician[]> {
  const term = `%${search.trim()}%`;
  return db.getAllAsync<Technician>(
    `SELECT * FROM techniciens
     WHERE active = 1 AND (nom LIKE ? OR specialite LIKE ? OR telephone LIKE ?)
     ORDER BY nom COLLATE NOCASE`,
    term,
    term,
    term
  );
}

export async function createTechnician(db: SQLiteDatabase, input: TechnicianInput) {
  const name = required(input.nom, 'Le nom du technicien');
  const specialty = required(input.specialite, 'La spécialité');
  const duplicate = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM techniciens
     WHERE active = 1 AND LOWER(TRIM(nom)) = LOWER(?) AND LOWER(TRIM(specialite)) = LOWER(?)
     LIMIT 1`,
    name,
    specialty
  );
  if (duplicate) {
    throw new Error('Un technicien avec ce nom et cette spécialité existe déjà.');
  }
  const result = await db.runAsync(
    `INSERT INTO techniciens (nom, specialite, telephone, contact_source_id)
     VALUES (?, ?, ?, ?)`,
    name,
    specialty,
    input.telephone?.trim() || null,
    input.contact_source_id ?? null
  );
  return result.lastInsertRowId;
}

export async function updateTechnician(
  db: SQLiteDatabase,
  id: number,
  input: TechnicianInput
) {
  const name = required(input.nom, 'Le nom du technicien');
  const specialty = required(input.specialite, 'La spécialité');
  const duplicate = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM techniciens
     WHERE active = 1 AND id != ?
       AND LOWER(TRIM(nom)) = LOWER(?) AND LOWER(TRIM(specialite)) = LOWER(?)
     LIMIT 1`,
    id,
    name,
    specialty
  );
  if (duplicate) {
    throw new Error('Un technicien avec ce nom et cette spécialité existe déjà.');
  }
  const result = await db.runAsync(
    `UPDATE techniciens
     SET nom = ?, specialite = ?, telephone = ?, contact_source_id = ?,
         updated_at = datetime('now')
     WHERE id = ? AND active = 1`,
    name,
    specialty,
    input.telephone?.trim() || null,
    input.contact_source_id ?? null,
    id
  );
  if (!result.changes) {
    throw new Error('Le technicien est introuvable.');
  }
}

export async function deactivateTechnician(db: SQLiteDatabase, id: number) {
  await db.runAsync(
    `UPDATE techniciens SET active = 0, updated_at = datetime('now')
     WHERE id = ?`,
    id
  );
}

export async function listInterventions(db: SQLiteDatabase): Promise<Intervention[]> {
  return db.getAllAsync<Intervention>(`
    SELECT i.*, e.nom AS equipement_nom, t.nom AS technicien_nom
    FROM interventions i
    JOIN equipements e ON e.id = i.equipement_id
    JOIN techniciens t ON t.id = i.technicien_id
    ORDER BY i.date DESC, i.id DESC
  `);
}

export async function createIntervention(db: SQLiteDatabase, input: InterventionInput) {
  const result = await db.runAsync(
    `INSERT INTO interventions
      (equipement_id, technicien_id, date, type, description,
       photo_avant_path, photo_apres_path, audio_path)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    requiredId(input.equipement_id, "L'équipement"),
    requiredId(input.technicien_id, 'Le technicien'),
    requiredDate(input.date, "La date de l'intervention"),
    input.type,
    required(input.description, 'La description'),
    input.photo_avant_path ?? null,
    input.photo_apres_path ?? null,
    input.audio_path ?? null
  );
  return result.lastInsertRowId;
}

export async function listPlannedMaintenance(
  db: SQLiteDatabase
): Promise<PlannedMaintenance[]> {
  return db.getAllAsync<PlannedMaintenance>(`
    SELECT m.*, e.nom AS equipement_nom, t.nom AS technicien_nom
    FROM maintenance_planifiee m
    JOIN equipements e ON e.id = m.equipement_id
    LEFT JOIN techniciens t ON t.id = m.technicien_id
    ORDER BY CASE WHEN m.statut = 'Planifiée' THEN 0 ELSE 1 END, m.date, m.id
  `);
}

export async function createPlannedMaintenance(
  db: SQLiteDatabase,
  input: PlannedMaintenanceInput
) {
  const result = await db.runAsync(
    `INSERT INTO maintenance_planifiee
      (equipement_id, technicien_id, date, heure, type, commentaire)
     VALUES (?, ?, ?, ?, ?, ?)`,
    requiredId(input.equipement_id, "L'équipement"),
    requiredId(input.technicien_id, 'Le technicien'),
    requiredDate(input.date, 'La date prévue'),
    requiredTime(input.heure),
    input.type,
    input.commentaire.trim()
  );
  return result.lastInsertRowId;
}

export async function updatePlannedMaintenance(
  db: SQLiteDatabase,
  id: number,
  input: PlannedMaintenanceInput
) {
  const result = await db.runAsync(
    `UPDATE maintenance_planifiee
     SET equipement_id = ?, technicien_id = ?, date = ?, heure = ?, type = ?, commentaire = ?,
         notification_id = NULL, updated_at = datetime('now')
     WHERE id = ?`,
    requiredId(input.equipement_id, "L'équipement"),
    requiredId(input.technicien_id, 'Le technicien'),
    requiredDate(input.date, 'La date prévue'),
    requiredTime(input.heure),
    input.type,
    input.commentaire.trim(),
    id
  );
  if (!result.changes) {
    throw new Error('La maintenance planifiée est introuvable.');
  }
}

export async function updateMaintenanceStatus(
  db: SQLiteDatabase,
  id: number,
  status: MaintenanceStatus,
  notificationId?: string | null
) {
  const result = await db.runAsync(
    `UPDATE maintenance_planifiee
     SET statut = ?, notification_id = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
    status,
    notificationId ?? null,
    id
  );
  if (!result.changes) {
    throw new Error('La maintenance planifiée est introuvable.');
  }
}

export async function setMaintenanceNotificationId(
  db: SQLiteDatabase,
  id: number,
  notificationId: string | null
) {
  const result = await db.runAsync(
    `UPDATE maintenance_planifiee
     SET notification_id = ?, updated_at = datetime('now')
     WHERE id = ?`,
    notificationId,
    id
  );
  if (!result.changes) {
    throw new Error('La maintenance planifiée est introuvable.');
  }
}

export async function removePlannedMaintenance(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM maintenance_planifiee WHERE id = ?', id);
}
