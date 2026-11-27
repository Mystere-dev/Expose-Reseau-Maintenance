import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { CameraCaptureModal, AudioMemoPlayer, MediaPreview, VoiceMemoControl } from '@/components/media-capture';
import {
  EmptyState,
  ErrorMessage,
  Field,
  FormModal,
  OptionPicker,
  Page,
  PageHeading,
  PrimaryButton,
  RecordCard,
  SecondaryButton,
} from '@/components/maintenance-ui';
import { ThemedText } from '@/components/themed-text';
import {
  createIntervention,
  listEquipments,
  listInterventions,
  listTechnicians,
} from '@/database';
import type { Equipment, Intervention, InterventionInput, Technician } from '@/database/types';

const initialForm: InterventionInput = {
  equipement_id: 0,
  technicien_id: 0,
  date: new Date().toISOString().slice(0, 10),
  type: 'Curative',
  description: '',
};

export default function InterventionsScreen() {
  const db = useSQLiteContext();
  const [rows, setRows] = useState<Intervention[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [form, setForm] = useState<InterventionInput>(initialForm);
  const [visible, setVisible] = useState(false);
  const [picker, setPicker] = useState<'equipment' | 'technician' | null>(null);
  const [cameraTarget, setCameraTarget] = useState<'before' | 'after' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recordingMemo, setRecordingMemo] = useState(false);

  const refresh = async () => {
    const [interventions, equipmentRows, technicianRows] = await Promise.all([
      listInterventions(db),
      listEquipments(db),
      listTechnicians(db),
    ]);
    setRows(interventions);
    setEquipments(equipmentRows);
    setTechnicians(technicianRows);
  };

  useEffect(() => {
    let active = true;
    Promise.all([listInterventions(db), listEquipments(db), listTechnicians(db)])
      .then(([interventions, equipmentRows, technicianRows]) => {
        if (active) {
          setRows(interventions);
          setEquipments(equipmentRows);
          setTechnicians(technicianRows);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Impossible de charger les interventions.');
        }
      });
    return () => {
      active = false;
    };
  }, [db]);

  const startCreate = () => {
    setError(null);
    setForm({
      ...initialForm,
      equipement_id: equipments[0]?.id ?? 0,
      technicien_id: technicians[0]?.id ?? 0,
    });
    setVisible(true);
  };

  const save = async () => {
    if (saving || recordingMemo) {
      return;
    }
    if (!equipments.some((item) => item.id === form.equipement_id) ||
      !technicians.some((item) => item.id === form.technicien_id)) {
      setError('Sélectionnez un équipement et un technicien actifs avant l’enregistrement.');
      return;
    }
    if (!form.description.trim()) {
      setError('La description des travaux est obligatoire.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createIntervention(db, form);
      setVisible(false);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "L'intervention n'a pas pu être enregistrée.");
    } finally {
      setSaving(false);
    }
  };

  const selectedEquipment = equipments.find((item) => item.id === form.equipement_id);
  const selectedTechnician = technicians.find((item) => item.id === form.technicien_id);

  const openCamera = (target: 'before' | 'after') => {
    setVisible(false);
    setTimeout(() => setCameraTarget(target), 350);
  };

  const closeCamera = () => {
    setCameraTarget(null);
    setVisible(true);
  };

  return (
    <Page>
      <PageHeading
        eyebrow="Suivi opérationnel"
        title="Interventions"
        description="Historique des travaux avec équipement et technicien associés."
      />
      <PrimaryButton label="Nouvelle intervention" onPress={startCreate} />
      {error && !visible ? <ErrorMessage>{error}</ErrorMessage> : null}
      {rows.length === 0 ? (
        <EmptyState
          title="Aucune intervention"
          description="Les interventions enregistrées apparaîtront ici avec leur historique."
        />
      ) : rows.map((item) => (
        <RecordCard
          key={item.id}
          title={item.equipement_nom}
          subtitle={`${item.technicien_nom} • ${item.date}`}
          detail={item.description}
          badge={item.type}
        >
          <View style={mediaLine}>
            <MediaPreview uri={item.photo_avant_path} label="Photo avant" />
            <MediaPreview uri={item.photo_apres_path} label="Photo après" />
            <AudioMemoPlayer uri={item.audio_path} />
            {!item.photo_avant_path && !item.photo_apres_path && !item.audio_path ? (
              <ThemedText type="small" themeColor="textSecondary">Aucun média associé</ThemedText>
            ) : null}
          </View>
        </RecordCard>
      ))}
      <FormModal
        visible={visible}
        title={
          picker
            ? picker === 'equipment'
              ? 'Choisir un équipement'
              : 'Choisir un technicien'
            : 'Nouvelle intervention'
        }
        onClose={() => {
          if (picker) {
            setPicker(null);
            return;
          }
          if (recordingMemo) {
            setError('Arrêtez et conservez le mémo vocal avant de fermer.');
            return;
          }
          setVisible(false);
        }}
        onSave={save}
        saving={saving}
        saveDisabled={picker !== null || recordingMemo || equipments.length === 0 || technicians.length === 0}>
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
                description="Ajoutez au moins un équipement et un technicien avant de créer une intervention."
              />
            ) : (
              <>
                <SelectButton
                  label="Équipement"
                  value={selectedEquipment ? `${selectedEquipment.nom} • ${selectedEquipment.localisation}` : 'Choisir un équipement'}
                  onPress={() => setPicker('equipment')}
                />
                <SelectButton
                  label="Technicien"
                  value={selectedTechnician ? `${selectedTechnician.nom} • ${selectedTechnician.specialite}` : 'Choisir un technicien'}
                  onPress={() => setPicker('technician')}
                />
                <View style={{ gap: 7 }}>
                  <ThemedText type="smallBold">Type d’intervention</ThemedText>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {(['Préventive', 'Curative'] as const).map((type) => (
                      <Pressable
                        key={type}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: form.type === type }}
                        onPress={() => setForm((current) => ({ ...current, type }))}
                        style={[
                          typeOption,
                          form.type === type && selectedTypeOption,
                        ]}>
                        <ThemedText
                          type="smallBold"
                          style={form.type === type ? selectedTypeLabel : undefined}>
                          {type}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <Field label="Date (AAAA-MM-JJ)" value={form.date} onChangeText={(date) => setForm((current) => ({ ...current, date }))} placeholder="2026-10-28" />
                <Field label="Description des travaux" value={form.description} onChangeText={(description) => setForm((current) => ({ ...current, description }))} placeholder="Décrivez les travaux réalisés ou à réaliser…" multiline />
                <ThemedText type="smallBold">Preuves de maintenance</ThemedText>
                <SecondaryButton label="Prendre une photo avant" onPress={() => openCamera('before')} />
                <MediaPreview uri={form.photo_avant_path} label="Photo avant" />
                <SecondaryButton label="Prendre une photo après" onPress={() => openCamera('after')} />
                <MediaPreview uri={form.photo_apres_path} label="Photo après" />
                <VoiceMemoControl
                  uri={form.audio_path}
                  onChange={(audio_path) => setForm((current) => ({ ...current, audio_path }))}
                  onRecordingChange={setRecordingMemo}
                />
              </>
            )}
          </>
        )}
      </FormModal>
      <CameraCaptureModal
        visible={cameraTarget !== null}
        onClose={closeCamera}
        onCaptured={(uri) => {
          setForm((current) => ({
            ...current,
            ...(cameraTarget === 'before'
              ? { photo_avant_path: uri }
              : { photo_apres_path: uri }),
          }));
          closeCamera();
        }}
      />
    </Page>
  );
}

function SelectButton({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <View style={{ gap: 7 }}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [selectStyle, pressed && { opacity: 0.7 }]}>
        <ThemedText>{value}</ThemedText>
      </Pressable>
    </View>
  );
}

const selectStyle = {
  minHeight: 48,
  justifyContent: 'center',
  paddingHorizontal: 13,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: '#D5DBE1',
  backgroundColor: '#FFFFFF',
} as const;
const typeOption = {
  flex: 1,
  minHeight: 44,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 12,
  borderWidth: 1,
  borderColor: '#D5DBE1',
  backgroundColor: '#FFFFFF',
} as const;
const selectedTypeOption = { borderColor: '#176B63', backgroundColor: '#D9EFEB' } as const;
const selectedTypeLabel = { color: '#176B63' } as const;
const mediaLine = { borderTopWidth: 1, borderTopColor: '#D5DBE1', paddingTop: 9 } as const;
