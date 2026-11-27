import { router, useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { useNetworkState } from 'expo-network';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { EquipmentMap } from '@/components/equipment-map';
import { ErrorMessage, Page, PageHeading, PrimaryButton, SecondaryButton } from '@/components/maintenance-ui';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { listEquipments } from '@/database';
import type { Equipment } from '@/database/types';

export default function ConnectivityScreen() {
  const db = useSQLiteContext();
  const network = useNetworkState();
  const watch = useRef<Location.LocationSubscription | null>(null);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    let active = true;
    listEquipments(db)
      .then((items) => {
        if (active) {
          setEquipments(items);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setLocationError(cause instanceof Error ? cause.message : 'Impossible de charger les équipements.');
        }
      });
    return () => {
      active = false;
    };
  }, [db]);

  const stopTracking = useCallback(() => {
    watch.current?.remove();
    watch.current = null;
    setTracking(false);
  }, []);

  useFocusEffect(
    useCallback(() => () => stopTracking(), [stopTracking])
  );

  const locate = async () => {
    setLocating(true);
    setLocationError(null);
    stopTracking();
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        throw new Error('Permission de localisation refusée. Autorisez-la dans les réglages pour afficher votre position.');
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        throw new Error('La localisation est désactivée sur cet appareil.');
      }
      const initialPosition = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation(initialPosition);
      watch.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 10,
          timeInterval: 5000,
        },
        setLocation,
        (message) => setLocationError(message)
      );
      setTracking(true);
    } catch (cause) {
      setLocationError(cause instanceof Error ? cause.message : 'La position actuelle est indisponible.');
    } finally {
      setLocating(false);
    }
  };

  const networkLabel =
    network.isConnected === undefined
      ? 'État réseau en cours de détection…'
      : network.isConnected
        ? 'Réseau connecté'
        : 'Aucun réseau connecté';
  const internetLabel =
    network.isInternetReachable === undefined
      ? 'Accès Internet non déterminé'
      : network.isInternetReachable
        ? 'Internet joignable'
        : 'Internet non joignable';
  const locatedEquipment = equipments.filter(
    (item) => item.latitude != null && item.longitude != null
  );

  return (
    <Page>
      <PageHeading
        eyebrow="État du terminal"
        title="Connectivité & carte"
        description="État réseau en direct, position du technicien et équipements géolocalisés."
      />
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="subtitle">Connexion réseau</ThemedText>
        <ThemedText type="smallBold">{networkLabel}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Internet : {internetLabel}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Type de réseau : {network.type ?? 'Inconnu'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          L’application ne possède pas encore de serveur de synchronisation. La connectivité Internet ne signifie donc pas que des données peuvent être synchronisées.
        </ThemedText>
      </ThemedView>

      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="subtitle">Position du technicien</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Le suivi GPS ne démarre qu’après votre action et s’arrête quand vous quittez cet onglet.
        </ThemedText>
        {tracking ? (
          <SecondaryButton label="Arrêter le suivi GPS" onPress={stopTracking} />
        ) : (
          <PrimaryButton
            label={locating ? 'Localisation…' : 'Afficher ma position'}
            loading={locating}
            disabled={locating}
            onPress={() => void locate()}
          />
        )}
        {locationError ? <ErrorMessage>{locationError}</ErrorMessage> : null}
        {location ? (
          <ThemedText type="small">
            {location.coords.latitude.toFixed(6)}, {location.coords.longitude.toFixed(6)}
            {' • précision '}
            {location.coords.accuracy == null
              ? 'indisponible'
              : `${Math.round(location.coords.accuracy)} m`}
          </ThemedText>
        ) : null}
      </ThemedView>

      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="subtitle">Google Maps & équipements</ThemedText>
        <EquipmentMap
          equipment={locatedEquipment}
          location={location ? {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          } : null}
        />
        {locatedEquipment.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            Aucun équipement ne possède encore de coordonnées. Renseignez latitude et longitude dans sa fiche pour l’afficher sur la carte.
          </ThemedText>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            {locatedEquipment.length} équipement(s) géolocalisé(s).
          </ThemedText>
        )}
        <ThemedText type="small" themeColor="textSecondary">
          La carte native Google Maps nécessite une clé API configurée et un nouveau build; sans cette configuration, la carte iOS utilise Apple Plans.
        </ThemedText>
      </ThemedView>

      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="subtitle">Rappels de maintenance</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Les maintenances planifiées peuvent déclencher une notification locale à leur échéance. Vérifiez la permission Notifications et les réglages d’économie d’énergie du téléphone.
        </ThemedText>
        <SecondaryButton label="Ouvrir le planning" onPress={() => router.push('/planning')} />
      </ThemedView>
    </Page>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: 16,
    borderRadius: 16,
  },
});
