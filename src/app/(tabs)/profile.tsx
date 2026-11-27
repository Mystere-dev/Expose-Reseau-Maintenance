import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  ErrorMessage,
  Field,
  FormModal,
  Page,
  PageHeading,
} from '@/components/maintenance-ui';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

export default function ProfileScreen() {
  const [name, setName] = useState('Administrateur');
  const [email, setEmail] = useState('admin@maintenance.local');
  const [draftName, setDraftName] = useState(name);
  const [draftEmail, setDraftEmail] = useState(email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [editVisible, setEditVisible] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const openProfileEditor = () => {
    setDraftName(name);
    setDraftEmail(email);
    setNotice(null);
    setEditVisible(true);
  };

  const openPasswordEditor = () => {
    setCurrentPassword('');
    setNewPassword('');
    setNotice(null);
    setPasswordVisible(true);
  };

  return (
    <Page>
      <PageHeading
        eyebrow="Espace personnel"
        title="Mon profil"
        description="Aperçu de profil de démonstration, sans compte ni authentification."
      />
      {notice ? <ErrorMessage>{notice}</ErrorMessage> : null}
      <ThemedView type="backgroundElement" style={profileCard}>
        <View style={avatar}>
          <MaterialCommunityIcons name="account" size={38} color="#176B63" />
        </View>
        <ThemedText type="subtitle" style={profileName}>{name}</ThemedText>
        <ThemedText themeColor="textSecondary">{email}</ThemedText>
        <View style={demoBadge}>
          <ThemedText type="smallBold" style={demoLabel}>PROFIL FICTIF</ThemedText>
        </View>
      </ThemedView>
      <ThemedView type="backgroundElement" style={settingsCard}>
        <ThemedText type="smallBold">Compte</ThemedText>
        <ProfileAction
          icon="account-edit-outline"
          label="Modifier le profil"
          onPress={openProfileEditor}
        />
        <ProfileAction
          icon="lock-outline"
          label="Modifier le mot de passe"
          onPress={openPasswordEditor}
        />
        <ProfileAction
          icon="logout"
          label="Déconnexion"
          destructive
          onPress={() => setNotice('Aucune session réelle n’est ouverte : la déconnexion est une action de démonstration.')}
        />
      </ThemedView>
      <ThemedText type="small" themeColor="textSecondary">
        Les informations saisies ici restent temporaires et ne sont envoyées ni stockées dans un compte.
      </ThemedText>

      <FormModal
        visible={editVisible}
        title="Modifier le profil fictif"
        onClose={() => setEditVisible(false)}
        onSave={() => {
          setName(draftName.trim() || name);
          setEmail(draftEmail.trim() || email);
          setEditVisible(false);
          setNotice('Profil de démonstration mis à jour en mémoire uniquement.');
        }}
        saving={false}
        saveLabel="Mettre à jour">
        <Field label="Nom affiché" value={draftName} onChangeText={setDraftName} />
        <Field label="Adresse e-mail fictive" value={draftEmail} onChangeText={setDraftEmail} keyboardType="email-address" />
      </FormModal>
      <FormModal
        visible={passwordVisible}
        title="Mot de passe fictif"
        onClose={() => setPasswordVisible(false)}
        onSave={() => {
          setPasswordVisible(false);
          setNotice('Aucun mot de passe n’a été modifié : cette application de démonstration ne possède pas de compte.');
        }}
        saving={false}
        saveLabel="Simuler la modification"
        saveDisabled={!currentPassword || !newPassword}>
        <ThemedText type="small" themeColor="textSecondary">
          Aucun compte n’étant configuré, les champs ci-dessous ne sont pas transmis ni enregistrés.
        </ThemedText>
        <Field label="Mot de passe actuel (fictif)" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
        <Field label="Nouveau mot de passe (fictif)" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
      </FormModal>
    </Page>
  );
}

function ProfileAction({
  icon,
  label,
  onPress,
  destructive = false,
}: {
  icon: 'account-edit-outline' | 'lock-outline' | 'logout';
  label: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [profileAction, pressed && { opacity: 0.68 }]}>
      <MaterialCommunityIcons name={icon} size={22} color={destructive ? '#B42318' : '#176B63'} />
      <ThemedText type="smallBold" style={destructive ? { color: '#B42318' } : undefined}>{label}</ThemedText>
      <MaterialCommunityIcons name="chevron-right" size={21} color="#8794A0" />
    </Pressable>
  );
}

const profileCard = {
  alignItems: 'center',
  padding: 28,
  gap: 8,
  borderRadius: 24,
  backgroundColor: '#E8F4F2',
} as const;
const avatar = {
  width: 76,
  height: 76,
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: 8,
  borderRadius: 38,
  backgroundColor: '#FFFFFF',
} as const;
const profileName = { fontSize: 24, lineHeight: 30, textAlign: 'center' } as const;
const demoBadge = { marginTop: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#D5EAE6' } as const;
const demoLabel = { color: '#176B63', letterSpacing: 0.7 } as const;
const settingsCard = { padding: 18, borderRadius: 20, gap: 8 } as const;
const profileAction = { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: '#E4EAF0' } as const;
