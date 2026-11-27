import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { getDashboardSummary } from '@/database';
import type { DashboardSummary } from '@/database/types';

const emptySummary: DashboardSummary = {
  equipmentCount: 0,
  activeEquipmentCount: 0,
  technicianCount: 0,
  upcomingMaintenanceCount: 0,
  overdueMaintenanceCount: 0,
  interventionCount: 0,
};

export default function HomeScreen() {
  const db = useSQLiteContext();
  const [summary, setSummary] = useState(emptySummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getDashboardSummary(db)
      .then((result) => {
        if (active) {
          setSummary(result);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Erreur de lecture de la base locale.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [db]);

  const metrics = [
    { label: 'Équipements actifs', value: summary.activeEquipmentCount, detail: `${summary.equipmentCount} au total`, icon: 'desktop-tower-monitor' as const },
    { label: 'Techniciens', value: summary.technicianCount, detail: 'Équipe enregistrée', icon: 'account-group-outline' as const },
    { label: 'Maintenances à venir', value: summary.upcomingMaintenanceCount, detail: 'Planifiées', icon: 'calendar-clock' as const },
    { label: 'Interventions', value: summary.interventionCount, detail: 'Historique local', icon: 'tools' as const },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <ThemedView style={styles.hero}>
        <View style={styles.heroIcon}>
          <MaterialCommunityIcons name="tools" size={23} color="#FFFFFF" />
        </View>
        <ThemedText type="smallBold" style={styles.eyebrow}>MAINTENANCE • PARC INFORMATIQUE</ThemedText>
        <ThemedText type="title" style={styles.heading}>Bonjour, équipe technique</ThemedText>
        <ThemedText style={styles.heroDescription}>
          Votre parc, vos interventions et votre planning réunis au même endroit.
        </ThemedText>
      </ThemedView>

      {error ? (
        <ThemedView style={styles.error}>
          <ThemedText type="smallBold">Base de données indisponible</ThemedText>
          <ThemedText type="small">{error}</ThemedText>
        </ThemedView>
      ) : null}

      {loading ? (
        <ActivityIndicator accessibilityLabel="Chargement du tableau de bord" />
      ) : (
        <View style={styles.grid}>
          {metrics.map((metric) => (
            <ThemedView key={metric.label} type="backgroundElement" style={styles.metric}>
              <View style={styles.metricHeading}>
                <View style={styles.metricIcon}>
                  <MaterialCommunityIcons name={metric.icon} size={19} color="#176B63" />
                </View>
                <ThemedText type="small" themeColor="textSecondary" style={styles.metricLabel}>{metric.label}</ThemedText>
              </View>
              <ThemedText type="title" style={styles.metricValue}>{metric.value}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">{metric.detail}</ThemedText>
            </ThemedView>
          ))}
        </View>
      )}

      <View style={styles.quickActions}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>Accès rapide</ThemedText>
        <View style={styles.quickActionRow}>
          <Link href="/equipment" asChild>
            <Pressable style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="plus-circle-outline" size={23} color="#176B63" />
              <ThemedText type="smallBold">Ajouter un équipement</ThemedText>
            </Pressable>
          </Link>
          <Link href="/planning" asChild>
            <Pressable style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="calendar-plus" size={23} color="#176B63" />
              <ThemedText type="smallBold">Planifier</ThemedText>
            </Pressable>
          </Link>
        </View>
      </View>

      <ThemedView style={styles.notice}>
        <View style={styles.noticeDot} />
        <View style={styles.noticeCopy}>
          <ThemedText type="smallBold">Données stockées sur cet appareil</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Les informations métier restent disponibles sans connexion Internet.
          </ThemedText>
        </View>
      </ThemedView>

      {summary.overdueMaintenanceCount > 0 ? (
        <ThemedView style={styles.warning}>
          <ThemedText type="smallBold">
            {summary.overdueMaintenanceCount} maintenance(s) en retard
          </ThemedText>
        </ThemedView>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    padding: 20,
    gap: 20,
    paddingBottom: 44,
  },
  hero: {
    gap: 10,
    padding: 22,
    borderRadius: 24,
    backgroundColor: '#E8F4F2',
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#176B63',
  },
  eyebrow: {
    color: '#1D7A72',
    letterSpacing: 1.1,
  },
  heading: {
    fontSize: 27,
    lineHeight: 33,
  },
  heroDescription: {
    color: '#52636F',
    fontSize: 15,
    lineHeight: 23,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metric: {
    width: '48.5%',
    minHeight: 136,
    padding: 15,
    justifyContent: 'space-between',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E4EAF0',
    shadowColor: '#1C2B3A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  metricHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metricIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F4F2',
  },
  metricLabel: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  quickActions: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 26,
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickAction: {
    flex: 1,
    minHeight: 84,
    padding: 14,
    gap: 8,
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E4EAF0',
  },
  pressed: {
    opacity: 0.72,
  },
  metricValue: {
    fontSize: 30,
    lineHeight: 34,
  },
  error: {
    padding: 14,
    gap: 6,
    borderRadius: 12,
    backgroundColor: '#FCE9E8',
  },
  notice: {
    padding: 16,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#E8F4F2',
  },
  noticeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#1D7A72',
  },
  noticeCopy: {
    flex: 1,
    gap: 4,
  },
  warning: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#FFF0D5',
  },
});
