import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Alert, Platform, StyleSheet } from 'react-native';
import Constants from 'expo-constants';
import { useEffect, useRef } from 'react';

import type { Equipment } from '@/database/types';

type Coordinate = { latitude: number; longitude: number };
type LocatedEquipment = Equipment & { latitude: number; longitude: number };

function hasCoordinates(item: Equipment): item is LocatedEquipment {
  return item.latitude != null && item.longitude != null;
}

export function EquipmentMap({
  equipment,
  location,
}: {
  equipment: Equipment[];
  location: Coordinate | null;
}) {
  const locatedEquipment = equipment.filter(hasCoordinates);
  const first = locatedEquipment[0];
  const mapRef = useRef<MapView>(null);
  const mapConfig = Constants.expoConfig?.extra?.googleMaps;
  const iosGoogleMapsConfigured = mapConfig?.iosConfigured === true;
  const center = location ?? (first
    ? { latitude: first.latitude, longitude: first.longitude }
    : { latitude: -4.325, longitude: 15.322 });

  useEffect(() => {
    if (location) {
      mapRef.current?.animateToRegion(
        { ...location, latitudeDelta: 0.08, longitudeDelta: 0.08 },
        350
      );
    }
  }, [location]);

  return (
    <MapView
      ref={mapRef}
      provider={
        Platform.OS === 'android' || (Platform.OS === 'ios' && iosGoogleMapsConfigured)
          ? PROVIDER_GOOGLE
          : undefined
      }
      style={styles.map}
      initialRegion={{
        ...center,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      }}>
      {location ? <Marker coordinate={location} title="Technicien" pinColor="#176B63" /> : null}
      {locatedEquipment.map((item) => (
        <Marker
          key={item.id}
          coordinate={{ latitude: item.latitude, longitude: item.longitude }}
          title={item.nom}
          description={`${item.type} • ${item.localisation}`}
          onPress={() => Alert.alert(item.nom, `${item.type}\n${item.localisation}\n${item.statut}`)}
        />
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: {
    height: 280,
    width: '100%',
    borderRadius: 14,
  },
});
