export type EquipmentStatus = 'Actif' | 'En panne' | 'En maintenance' | 'Retiré';
export type MaintenanceType = 'Préventive' | 'Curative';
export type MaintenanceStatus = 'Planifiée' | 'Réalisée' | 'Annulée';

export interface Equipment {
  id: number;
  nom: string;
  type: string;
  localisation: string;
  date_installation: string;
  ip: string | null;
  latitude: number | null;
  longitude: number | null;
  statut: EquipmentStatus;
  active: number;
}

export interface Technician {
  id: number;
  nom: string;
  specialite: string;
  telephone: string | null;
  contact_source_id: string | null;
  active: number;
}

export interface Intervention {
  id: number;
  equipement_id: number;
  equipement_nom: string;
  technicien_id: number;
  technicien_nom: string;
  date: string;
  type: MaintenanceType;
  description: string;
  photo_avant_path: string | null;
  photo_apres_path: string | null;
  audio_path: string | null;
}

export interface PlannedMaintenance {
  id: number;
  equipement_id: number;
  equipement_nom: string;
  technicien_id: number | null;
  technicien_nom: string | null;
  date: string;
  heure: string;
  type: MaintenanceType;
  commentaire: string;
  statut: MaintenanceStatus;
  notification_id: string | null;
}

export interface DashboardSummary {
  equipmentCount: number;
  activeEquipmentCount: number;
  technicianCount: number;
  upcomingMaintenanceCount: number;
  overdueMaintenanceCount: number;
  interventionCount: number;
}

export interface EquipmentInput {
  nom: string;
  type: string;
  localisation: string;
  date_installation: string;
  ip?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  statut?: EquipmentStatus;
}

export interface TechnicianInput {
  nom: string;
  specialite: string;
  telephone?: string | null;
  contact_source_id?: string | null;
}

export interface InterventionInput {
  equipement_id: number;
  technicien_id: number;
  date: string;
  type: MaintenanceType;
  description: string;
  photo_avant_path?: string | null;
  photo_apres_path?: string | null;
  audio_path?: string | null;
}

export interface PlannedMaintenanceInput {
  equipement_id: number;
  technicien_id: number;
  date: string;
  heure: string;
  type: MaintenanceType;
  commentaire: string;
}
