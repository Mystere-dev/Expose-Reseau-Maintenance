import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import type { Equipment } from '@/database/types';

type Coordinate = { latitude: number; longitude: number };

export function EquipmentMap({
  equipment,
  location,
}: {
  equipment: Equipment[];
  location: Coordinate | null;
}) {
  const locatedEquipment = equipment.filter(
    (item): item is Equipment & { latitude: number; longitude: number } =>
      item.latitude != null && item.longitude != null
  );
  const first = locatedEquipment[0];
  const center = location ?? (first
    ? { latitude: first.latitude!, longitude: first.longitude! }
    : { latitude: -4.325, longitude: 15.322 });
  const mapUrl = `https://maps.google.com/maps?q=${center.latitude},${center.longitude}&z=14&output=embed`;

  return (
    <ThemedView type="backgroundElement" style={{ gap: 10 }}>
      <View style={{ overflow: 'hidden', borderRadius: 14 }}>
        <iframe
          title="Carte Google Maps des équipements"
          src={mapUrl}
          width="100%"
          height="280"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          style={{ border: 0 }}
        />
      </View>
      {location ? (
        <ThemedText type="small">
          Position du technicien : {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
        </ThemedText>
      ) : null}
      {locatedEquipment.map((item) => (
        <ThemedText key={item.id} type="small">
          {item.nom} • {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
        </ThemedText>
      ))}
    </ThemedView>
  );
}
