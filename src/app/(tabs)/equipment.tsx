import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import {
  EmptyState,
  ErrorMessage,
  Field,
  FormModal,
  Page,
  PageHeading,
  PrimaryButton,
  RecordActionMenu,
  RecordCard,
  confirmDestructive,
} from '@/components/maintenance-ui';
import { ThemedText } from '@/components/themed-text';
import {
  createEquipment,
  deactivateEquipment,
  listEquipments,
  updateEquipment,
} from '@/database';
import type { Equipment, EquipmentInput, EquipmentStatus } from '@/database/types';

const selectableStatuses: EquipmentStatus[] = ['Actif', 'En panne', 'En maintenance'];
const equipmentTypes = [
  'Ordinateur',
  'Serveur',
  'Routeur',
  'Switch',
  'Imprimante',
  'Point d’accès Wi-Fi',
  'Onduleur',
  'Pare-feu',
];
const initialForm: EquipmentInput = {
  nom: '',
  type: '',
  localisation: '',
  date_installation: new Date().toISOString().slice(0, 10),
  ip: '',
  latitude: null,
  longitude: null,
  statut: 'Actif',
};

export default function EquipmentScreen() {
  const db = useSQLiteContext();
  const [rows, setRows] = useState<Equipment[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Equipment | null>(null);
  const [form, setForm] = useState<EquipmentInput>(initialForm);
  const [latitudeText, setLatitudeText] = useState('');
  const [longitudeText, setLongitudeText] = useState('');
  const [customType, setCustomType] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = async (term = search) => {
    try {
      setRows(await listEquipments(db, term));
      setLoadError(null);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Impossible de charger les équipements.');
    }
  };

  useEffect(() => {
    let active = true;
    listEquipments(db, search).then((result) => {
      if (active) {
        setRows(result);
        setLoadError(null);
      }
    }).catch((cause: unknown) => {
      if (active) {
        setLoadError(cause instanceof Error ? cause.message : 'Impossible de charger les équipements.');
      }
    });
    return () => {
      active = false;
    };
  }, [db, search]);

  const startCreate = () => {
    setSelected(null);
    setForm({ ...initialForm });
    setLatitudeText('');
    setLongitudeText('');
    setCustomType(false);
    setError(null);
    setModalVisible(true);
  };

  const startEdit = (item: Equipment) => {
    setSelected(item);
    setCustomType(!equipmentTypes.includes(item.type));
    setLatitudeText(item.latitude == null ? '' : String(item.latitude));
    setLongitudeText(item.longitude == null ? '' : String(item.longitude));
    setForm({
      nom: item.nom,
      type: item.type,
      localisation: item.localisation,
      date_installation: item.date_installation,
      ip: item.ip ?? '',
      latitude: item.latitude,
      longitude: item.longitude,
      statut: item.statut,
    });
    setError(null);
    setModalVisible(true);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const coordinates = {
        latitude: latitudeText.trim() === '' ? null : Number(latitudeText.replace(',', '.')),
        longitude: longitudeText.trim() === '' ? null : Number(longitudeText.replace(',', '.')),
      };
      const input = { ...form, ...coordinates };
      if (selected) {
        await updateEquipment(db, selected.id, input);
      } else {
        await createEquipment(db, input);
      }
      setModalVisible(false);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "L'équipement n'a pas pu être enregistré.");
    } finally {
      setSaving(false);
    }
  };

  const archive = (item: Equipment) => {
    confirmDestructive(
      'Désactiver cet équipement ?',
      'Il sera retiré des listes actives; son historique de maintenance sera conservé.',
      'Désactiver',
      () => {
        void deactivateEquipment(db, item.id).then(() => refresh()).catch((cause: unknown) => {
          setLoadError(cause instanceof Error ? cause.message : 'La désactivation a échoué.');
        });
      }
    );
  };

  const updateForm = <K extends keyof EquipmentInput>(key: K, value: EquipmentInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <Page>
      <PageHeading
        eyebrow="Parc informatique"
        title="Équipements"
        description="Inventaire local, recherche par nom, type ou emplacement."
      />
      <TextInput
        accessibilityLabel="Rechercher un équipement"
        placeholder="Rechercher un équipement"
        placeholderTextColor="#7A808A"
        value={search}
        onChangeText={setSearch}
        style={searchInputStyle}
      />
      <PrimaryButton label="Ajouter un équipement" onPress={startCreate} />
      {loadError ? <ErrorMessage>{loadError}</ErrorMessage> : null}
      {rows.length === 0 && !loadError ? (
        <EmptyState
          title={search ? 'Aucun résultat' : 'Aucun équipement enregistré'}
          description={search ? 'Essayez un autre nom, type ou emplacement.' : 'Ajoutez le premier équipement du parc.'}
        />
      ) : rows.map((item) => (
        <RecordCard
          key={item.id}
          title={item.nom}
          subtitle={`${item.type} • ${item.localisation}`}
          detail={`${item.ip ? `IP ${item.ip} • ` : ''}Installé le ${item.date_installation}`}
          badge={item.statut}
          actions={(
            <RecordActionMenu actions={[
              { label: 'Modifier', onPress: () => startEdit(item) },
              { label: 'Désactiver', destructive: true, onPress: () => archive(item) },
            ]} />
          )}
        />
      ))}
      <FormModal
        visible={modalVisible}
        title={selected ? 'Modifier l’équipement' : 'Nouvel équipement'}
        onClose={() => setModalVisible(false)}
        onSave={save}
        saving={saving}>
        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        <Field label="Nom" value={form.nom} onChangeText={(value) => updateForm('nom', value)} placeholder="Ex. Routeur principal" />
        <ThemedText type="smallBold">Type d’équipement</ThemedText>
        <View style={typeOptions}>
          {equipmentTypes.map((type) => (
            <Pressable
              key={type}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: !customType && form.type === type }}
              onPress={() => {
                setCustomType(false);
                updateForm('type', type);
              }}
              style={[typeOption, !customType && form.type === type && selectedType]}>
              <MaterialCommunityIcons
                name={!customType && form.type === type ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                size={18}
                color={!customType && form.type === type ? '#176B63' : '#697784'}
              />
              <ThemedText type="small">{type}</ThemedText>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: customType }}
            onPress={() => {
              setCustomType(true);
              if (!customType) updateForm('type', '');
            }}
            style={[typeOption, customType && selectedType]}>
            <MaterialCommunityIcons
              name={customType ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
              size={18}
              color={customType ? '#176B63' : '#697784'}
            />
            <ThemedText type="small">Autre type</ThemedText>
          </Pressable>
        </View>
        {customType ? (
          <Field label="Préciser le type" value={form.type} onChangeText={(value) => updateForm('type', value)} placeholder="Type d’équipement personnalisé" />
        ) : null}
        <Field label="Localisation" value={form.localisation} onChangeText={(value) => updateForm('localisation', value)} placeholder="Salle serveur" />
        <Field label="Date d’installation (AAAA-MM-JJ)" value={form.date_installation} onChangeText={(value) => updateForm('date_installation', value)} placeholder="2026-10-28" />
        <Field label="Adresse IP (facultative)" value={form.ip ?? ''} onChangeText={(value) => updateForm('ip', value)} placeholder="192.168.1.10" />
        <Field label="Latitude (facultative)" value={latitudeText} onChangeText={setLatitudeText} placeholder="-11.664" keyboardType="numbers-and-punctuation" />
        <Field label="Longitude (facultative)" value={longitudeText} onChangeText={setLongitudeText} placeholder="27.479" keyboardType="numbers-and-punctuation" />
        <ThemedText type="smallBold">État de l’équipement</ThemedText>
        <View style={statusOptions}>
          {selectableStatuses.map((status) => (
            <Pressable
              key={status}
              accessibilityRole="button"
              onPress={() => updateForm('statut', status)}
              style={[statusOption, form.statut === status && selectedStatus]}>
              <ThemedText type="small">{status}</ThemedText>
            </Pressable>
          ))}
        </View>
      </FormModal>
    </Page>
  );
}

const searchInputStyle = {
  minHeight: 48,
  paddingHorizontal: 13,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: '#D5DBE1',
  color: '#17212B',
  backgroundColor: '#FFFFFF',
  fontSize: 16,
} as const;
const typeOptions = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;
const typeOption = { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 42, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: '#D5DBE1', backgroundColor: '#FFFFFF' } as const;
const selectedType = { borderColor: '#176B63', backgroundColor: '#E1F2EF' } as const;
const statusOptions = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;
const statusOption = { borderWidth: 1, borderColor: '#CAD2D9', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 18 } as const;
const selectedStatus = { borderColor: '#176B63', backgroundColor: '#D9EFEB' } as const;
