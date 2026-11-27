import {
  Contact,
  ContactField,
  ContactsSortOrder,
  requestPermissionsAsync,
} from 'expo-contacts';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import type { PartialContactDetails } from 'expo-contacts';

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
  SecondaryButton,
  confirmDestructive,
} from '@/components/maintenance-ui';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  createTechnician,
  deactivateTechnician,
  listTechnicians,
  updateTechnician,
} from '@/database';
import type { Technician, TechnicianInput } from '@/database/types';

const CONTACT_FIELDS = [
  ContactField.FULL_NAME,
  ContactField.GIVEN_NAME,
  ContactField.FAMILY_NAME,
  ContactField.PHONES,
] as const;
type DeviceContact = PartialContactDetails<typeof CONTACT_FIELDS>;

const initialForm: TechnicianInput = { nom: '', specialite: '', telephone: '' };
type Section = 'technicians' | 'resources';

export default function TeamAndResourcesScreen() {
  const db = useSQLiteContext();
  const [section, setSection] = useState<Section>('technicians');
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [form, setForm] = useState<TechnicianInput>(initialForm);
  const [editing, setEditing] = useState<Technician | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [contactsVisible, setContactsVisible] = useState(false);
  const [contacts, setContacts] = useState<DeviceContact[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refresh = async () => {
    const technicianRows = await listTechnicians(db);
    setTechnicians(technicianRows);
  };

  useEffect(() => {
    let active = true;
    listTechnicians(db)
      .then((technicianRows) => {
        if (active) {
          setTechnicians(technicianRows);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Impossible de charger les données.');
        }
      });
    return () => {
      active = false;
    };
  }, [db]);

  const startCreate = () => {
    setEditing(null);
    setForm({ ...initialForm });
    setError(null);
    setFormVisible(true);
  };

  const startEdit = (technician: Technician) => {
    setEditing(technician);
    setForm({
      nom: technician.nom,
      specialite: technician.specialite,
      telephone: technician.telephone ?? '',
      contact_source_id: technician.contact_source_id,
    });
    setError(null);
    setFormVisible(true);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateTechnician(db, editing.id, form);
      } else {
        await createTechnician(db, form);
      }
      setFormVisible(false);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Le technicien ne peut pas être enregistré.');
    } finally {
      setSaving(false);
    }
  };

  const importContacts = async () => {
    if (Platform.OS === 'web') {
      setError('La lecture du carnet de contacts nécessite un appareil Android ou iOS.');
      return;
    }
    setError(null);
    try {
      const permission = await requestPermissionsAsync();
      if (!permission.granted) {
        setError('Permission Contacts refusée. Vous pouvez toujours créer un technicien manuellement.');
        return;
      }
      const result = await Contact.getAllDetails(CONTACT_FIELDS, {
        limit: 100,
        sortOrder: ContactsSortOrder.GivenName,
      });
      setContacts(result);
      setContactsVisible(true);
      if (result.length === 0) {
        setError('Aucun contact disponible dans le carnet du téléphone.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de lire les contacts.');
    }
  };

  const selectContact = (contact: DeviceContact) => {
    const name = contact.fullName?.trim() ||
      [contact.givenName, contact.familyName].filter(Boolean).join(' ').trim();
    setEditing(null);
    setForm({
      nom: name,
      specialite: '',
      telephone: contact.phones?.[0]?.number ?? '',
      contact_source_id: contact.id,
    });
    setError(null);
    setContactsVisible(false);
    setFormVisible(true);
  };

  const archive = (technician: Technician) => {
    confirmDestructive(
      'Désactiver ce technicien ?',
      'Ses interventions historiques seront conservées.',
      'Désactiver',
      () => {
        void deactivateTechnician(db, technician.id).then(() => refresh()).catch((cause: unknown) => {
          setError(cause instanceof Error ? cause.message : 'La désactivation a échoué.');
        });
      }
    );
  };

  return (
    <Page>
      <PageHeading
        eyebrow="Équipe et appareil"
        title="Techniciens & outils"
        description="Gestion des techniciens et accès contrôlé aux ressources du téléphone."
      />
      <View style={sectionTabs}>
        <SectionButton selected={section === 'technicians'} label="Techniciens" onPress={() => setSection('technicians')} />
        <SectionButton selected={section === 'resources'} label="Ressources" onPress={() => setSection('resources')} />
      </View>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}

      {section === 'technicians' ? (
        <>
          <PrimaryButton label="Ajouter un technicien" onPress={startCreate} />
          <SecondaryButton label="Importer depuis les contacts" onPress={() => void importContacts()} />
          {technicians.length === 0 ? (
            <EmptyState title="Aucun technicien" description="Ajoutez un technicien ou préremplissez sa fiche à partir d’un contact." />
          ) : technicians.map((technician) => (
            <RecordCard
              key={technician.id}
              title={technician.nom}
              subtitle={technician.specialite}
              detail={technician.telephone || 'Aucun numéro enregistré'}
              badge="Actif"
              actions={(
                <RecordActionMenu actions={[
                  { label: 'Modifier', onPress: () => startEdit(technician) },
                  { label: 'Désactiver', destructive: true, onPress: () => archive(technician) },
                ]} />
              )}
            />
          ))}
        </>
      ) : (
        <ThemedView type="backgroundElement" style={resourceCard}>
          <ThemedText type="subtitle">Réseau et cartographie</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Consultez l’état réseau en direct, la position du technicien et la carte des équipements.
          </ThemedText>
          <SecondaryButton
            label="Ouvrir Connectivité & carte"
            onPress={() => router.push('/connectivity')}
          />
        </ThemedView>
      )}

      <FormModal
        visible={formVisible}
        title={editing ? 'Modifier le technicien' : 'Nouveau technicien'}
        onClose={() => setFormVisible(false)}
        onSave={() => void save()}
        saving={saving}>
        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        <Field label="Nom" value={form.nom} onChangeText={(nom) => setForm((current) => ({ ...current, nom }))} placeholder="Nom complet" />
        <Field label="Spécialité" value={form.specialite} onChangeText={(specialite) => setForm((current) => ({ ...current, specialite }))} placeholder="Réseaux, systèmes…" />
        <Field label="Téléphone (facultatif)" value={form.telephone ?? ''} onChangeText={(telephone) => setForm((current) => ({ ...current, telephone }))} placeholder="+243…" keyboardType="phone-pad" />
        {form.contact_source_id ? (
          <ThemedText type="small" themeColor="textSecondary">
            Prérempli depuis un contact. Le carnet d’adresses n’a pas été modifié.
          </ThemedText>
        ) : null}
      </FormModal>
      <Modal visible={contactsVisible} animationType="slide" onRequestClose={() => setContactsVisible(false)}>
        <ThemedView style={contactModal}>
          <ThemedText type="title">Sélectionner un contact</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Le contact sert uniquement à préremplir ce formulaire; aucune modification n’est faite dans le carnet.
          </ThemedText>
          <ScrollView>
            {contacts.map((contact) => (
              <Pressable
                key={contact.id}
                onPress={() => selectContact(contact)}
                style={({ pressed }) => [contactRow, pressed && { opacity: 0.7 }]}>
                <ThemedText type="smallBold">
                  {contact.fullName || [contact.givenName, contact.familyName].filter(Boolean).join(' ') || 'Contact sans nom'}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {contact.phones?.[0]?.number ?? 'Aucun numéro'}
                </ThemedText>
              </Pressable>
            ))}
          </ScrollView>
          <SecondaryButton label="Fermer" onPress={() => setContactsVisible(false)} />
        </ThemedView>
      </Modal>
    </Page>
  );
}

function SectionButton({
  selected,
  label,
  onPress,
}: {
  selected: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[sectionButton, selected && selectedSection]}>
      <ThemedText type="smallBold" style={selected ? selectedLabel : undefined}>{label}</ThemedText>
    </Pressable>
  );
}

const sectionTabs = { flexDirection: 'row', gap: 8 } as const;
const sectionButton = { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 13, backgroundColor: '#E8EDF0' } as const;
const selectedSection = { backgroundColor: '#D9EFEB' } as const;
const selectedLabel = { color: '#176B63' } as const;
const resourceCard = { padding: 16, borderRadius: 16, gap: 10 } as const;
const contactModal = { flex: 1, padding: 20, paddingTop: 32, gap: 14 } as const;
const contactRow = { paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#CAD2D9', gap: 4 } as const;
