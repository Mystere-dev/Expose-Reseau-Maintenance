import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import {
  EmptyState,
  ErrorMessage,
  Field,
  FormModal,
  OptionPicker,
  Page,
  PageHeading,
  PrimaryButton,
  RecordActionMenu,
  RecordCard,
  confirmDestructive,
} from '@/components/maintenance-ui';
import { ThemedText } from '@/components/themed-text';
import {
  createPlannedMaintenance,
  listEquipments,
  listPlannedMaintenance,
  listTechnicians,
  removePlannedMaintenance,
  setMaintenanceNotificationId,
  updateMaintenanceStatus,
  updatePlannedMaintenance,
} from '@/database';
import type {
  Equipment,
  MaintenanceStatus,
  MaintenanceType,
  PlannedMaintenance,
  PlannedMaintenanceInput,
  Technician,
} from '@/database/types';

const initialForm: PlannedMaintenanceInput = {
  equipement_id: 0,
  technicien_id: 0,
  date: new Date().toISOString().slice(0, 10),
  heure: '09:00',
  type: 'Préventive',
  commentaire: '',
};
const types: MaintenanceType[] = ['Préventive', 'Curative'];

export default function PlanningScreen() {
  const db = useSQLiteContext();
  const [rows, setRows] = useState<PlannedMaintenance[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [form, setForm] = useState<PlannedMaintenanceInput>(initialForm);
  const [editing, setEditing] = useState<PlannedMaintenance | null>(null);
  const [visible, setVisible] = useState(false);
  const [picker, setPicker] = useState<'equipment' | 'technician' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    const [maintenanceRows, equipmentRows, technicianRows] = await Promise.all([
      listPlannedMaintenance(db),
      listEquipments(db),
      listTechnicians(db),
    ]);
    setRows(maintenanceRows);
    setEquipments(equipmentRows);
    setTechnicians(technicianRows);
  };

  useEffect(() => {
    let active = true;
    Promise.all([listPlannedMaintenance(db), listEquipments(db), listTechnicians(db)])
      .then(([maintenanceRows, equipmentRows, technicianRows]) => {
        if (active) {
          setRows(maintenanceRows);
          setEquipments(equipmentRows);
          setTechnicians(technicianRows);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Impossible de charger le planning.');
        }
      });
    return () => {
      active = false;
    };
  }, [db]);

  const save = async () => {
    if (saving) {
      return;
    }
    if (!equipments.some((item) => item.id === form.equipement_id) ||
      !technicians.some((item) => item.id === form.technicien_id)) {
      setError('Sélectionnez un équipement et un technicien actifs avant l’enregistrement.');
      return;
    }
    setSaving(true);
    setError(null);
    const triggerDate = new Date(`${form.date}T${form.heure}:00`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(form.date) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.heure) ||
      Number.isNaN(triggerDate.getTime())
    ) {
      setError('Saisissez une date valide au format AAAA-MM-JJ et une heure au format HH:MM.');
      setSaving(false);
      return;
    }

    let maintenanceId = editing?.id;
    try {
      if (editing?.notification_id) {
        await Notifications.cancelScheduledNotificationAsync(editing.notification_id);
      }
      if (editing) {
        await updatePlannedMaintenance(db, editing.id, form);
      } else {
        maintenanceId = await createPlannedMaintenance(db, form);
      }
      setVisible(false);
      await refresh();
      if (maintenanceId && triggerDate.getTime() > Date.now()) {
        let scheduledNotificationId: string | null = null;
        try {
          if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('maintenance', {
              name: 'Rappels de maintenance',
              importance: AndroidImportance.DEFAULT,
            });
          }
          let permission = await Notifications.getPermissionsAsync();
          if (!permission.granted) {
            permission = await Notifications.requestPermissionsAsync();
          }
          if (!permission.granted) {
            setError('Maintenance enregistrée, mais la permission de notification est refusée.');
            return;
          }
          scheduledNotificationId = await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Maintenance planifiée',
              body: `${form.type} • ${equipments.find((item) => item.id === form.equipement_id)?.nom ?? 'Équipement'} • ${technicians.find((item) => item.id === form.technicien_id)?.nom ?? 'Technicien'} à ${form.heure}`,
              data: { maintenanceId },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: triggerDate,
              ...(Platform.OS === 'android' ? { channelId: 'maintenance' } : {}),
            },
          });
          await setMaintenanceNotificationId(db, maintenanceId, scheduledNotificationId);
          scheduledNotificationId = null;
        } catch (cause) {
          if (scheduledNotificationId) {
            try {
              await Notifications.cancelScheduledNotificationAsync(scheduledNotificationId);
            } catch (cancelCause) {
              setError(
                `Le rappel a été créé mais sa liaison à la maintenance a échoué et son annulation a aussi échoué: ${
                  cancelCause instanceof Error ? cancelCause.message : 'erreur inconnue'
                }`
              );
              return;
            }
          }
          setError(
            `Maintenance enregistrée, mais le rappel n’a pas pu être planifié: ${
              cause instanceof Error ? cause.message : 'erreur de notification'
            }`
          );
        }
      } else if (maintenanceId) {
        setError('Maintenance enregistrée sans rappel, car sa date et son heure sont déjà passées.');
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'La maintenance ne peut pas être planifiée.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (id: number, status: MaintenanceStatus) => {
    try {
      const item = rows.find((row) => row.id === id);
      if (item?.notification_id) {
        await Notifications.cancelScheduledNotificationAsync(item.notification_id);
      }
      await updateMaintenanceStatus(db, id, status);
      await refresh();
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'La mise à jour du statut a échoué.');
    }
  };

  const startEdit = (item: PlannedMaintenance) => {
    setEditing(item);
    setForm({
      equipement_id: item.equipement_id,
      technicien_id: item.technicien_id ?? 0,
      date: item.date,
      heure: item.heure,
      type: item.type,
      commentaire: item.commentaire,
    });
    setError(null);
    setVisible(true);
  };

  const confirmDelete = (item: PlannedMaintenance) => {
    confirmDestructive(
      'Supprimer cette maintenance ?',
      `La planification de ${item.equipement_nom} sera supprimée.`,
      'Supprimer',
      () => {
        void (async () => {
          try {
            if (item.notification_id) {
              await Notifications.cancelScheduledNotificationAsync(item.notification_id);
            }
            await removePlannedMaintenance(db, item.id);
            await refresh();
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'La suppression a échoué.');
          }
        })();
      }
    );
  };

  const selectedEquipment = equipments.find((item) => item.id === form.equipement_id);
  const selectedTechnician = technicians.find((item) => item.id === form.technicien_id);

  return (
    <Page>
      <PageHeading
        eyebrow="Calendrier de maintenance"
        title="Planning"
        description="Maintenances chronologiques, avec statut et historique local."
      />
      <PrimaryButton
        label="Planifier une maintenance"
        onPress={() => {
          setError(null);
          setEditing(null);
          setForm({
            ...initialForm,
            equipement_id: equipments[0]?.id ?? 0,
            technicien_id: technicians[0]?.id ?? 0,
          });
          setVisible(true);
        }}
      />
      {error && !visible ? <ErrorMessage>{error}</ErrorMessage> : null}
      {rows.length === 0 ? (
        <EmptyState title="Planning vide" description="Les prochaines opérations de maintenance apparaîtront ici." />
      ) : rows.map((item) => (
        <RecordCard
          key={item.id}
          title={item.equipement_nom}
          subtitle={`${item.date} • ${item.type} • ${item.technicien_nom ?? 'Technicien non assigné'}`}
          detail={item.commentaire || 'Aucun commentaire'}
          badge={item.statut}
          actions={(
            <RecordActionMenu actions={[
              { label: 'Modifier', onPress: () => startEdit(item) },
              ...(item.statut === 'Planifiée'
                ? [
                    { label: 'Marquer réalisée', onPress: () => void changeStatus(item.id, 'Réalisée') },
                    { label: 'Annuler cette maintenance', onPress: () => void changeStatus(item.id, 'Annulée') },
                  ]
                : []),
              { label: 'Supprimer', destructive: true, onPress: () => confirmDelete(item) },
            ]} />
          )}
        />
      ))}
      <FormModal
        visible={visible}
        title={
          picker
            ? picker === 'equipment'
              ? 'Choisir un équipement'
              : 'Choisir un technicien'
            : editing
              ? 'Modifier la maintenance'
              : 'Nouvelle maintenance'
        }
        onClose={() => {
          if (picker) {
            setPicker(null);
            return;
          }
          setVisible(false);
        }}
        onSave={save}
        saving={saving}
        saveDisabled={picker !== null || equipments.length === 0 || technicians.length === 0}>
        {picker ? (
          <OptionPicker
            title={picker === 'equipment' ? 'Équipements disponibles' : 'Techniciens disponibles'}
            options={
              picker === 'equipment'
                ? equipments.map((item) => ({
                    id: item.id,
                    label: item.nom,
                    detail: `${item.type} • ${item.localisation}`,
                  }))
                : technicians.map((item) => ({
                    id: item.id,
                    label: item.nom,
                    detail: item.specialite,
                  }))
            }
            onClose={() => setPicker(null)}
            onSelect={(id) => {
              setForm((current) => ({
                ...current,
                ...(picker === 'equipment'
                  ? { equipement_id: id }
                  : { technicien_id: id }),
              }));
              setPicker(null);
            }}
          />
        ) : (
          <>
            {error ? <ErrorMessage>{error}</ErrorMessage> : null}
            {equipments.length === 0 || technicians.length === 0 ? (
              <EmptyState
                title="Références nécessaires"
                description="Ajoutez au moins un équipement et un technicien avant de planifier une maintenance."
              />
            ) : (
              <>
                <View style={{ gap: 7 }}>
                  <ThemedText type="smallBold">Équipement</ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    style={selectStyle}
                    onPress={() => setPicker('equipment')}>
                    <ThemedText>
                      {selectedEquipment
                        ? `${selectedEquipment.nom} • ${selectedEquipment.localisation}`
                        : 'Choisir un équipement'}
                    </ThemedText>
                  </Pressable>
                </View>
                <View style={{ gap: 7 }}>
                  <ThemedText type="smallBold">Technicien responsable</ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    style={selectStyle}
                    onPress={() => setPicker('technician')}>
                    <ThemedText>
                      {selectedTechnician
                        ? `${selectedTechnician.nom} • ${selectedTechnician.specialite}`
                        : 'Choisir un technicien'}
                    </ThemedText>
                  </Pressable>
                </View>
                <Field label="Date prévue (AAAA-MM-JJ)" value={form.date} onChangeText={(date) => setForm((current) => ({ ...current, date }))} placeholder="2026-10-28" />
                <Field label="Heure du rappel (HH:MM)" value={form.heure} onChangeText={(heure) => setForm((current) => ({ ...current, heure }))} placeholder="09:00" />
                <ThemedText type="smallBold">Type</ThemedText>
                <View style={typeOptions}>
                  {types.map((type) => (
                    <Pressable
                      key={type}
                      accessibilityRole="button"
                      onPress={() => setForm((current) => ({ ...current, type }))}
                      style={[typeButton, form.type === type && selectedType]}>
                      <ThemedText type="small">{type}</ThemedText>
                    </Pressable>
                  ))}
                </View>
                <Field label="Commentaire" value={form.commentaire} onChangeText={(commentaire) => setForm((current) => ({ ...current, commentaire }))} placeholder="Précisions utiles…" multiline />
              </>
            )}
          </>
        )}
      </FormModal>
    </Page>
  );
}

const typeOptions = { flexDirection: 'row', gap: 8 } as const;
const typeButton = { paddingVertical: 9, paddingHorizontal: 13, borderRadius: 20, borderWidth: 1, borderColor: '#CAD2D9' } as const;
const selectedType = { borderColor: '#176B63', backgroundColor: '#D9EFEB' } as const;
const selectStyle = { minHeight: 48, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: '#D5DBE1', backgroundColor: '#FFFFFF' } as const;
