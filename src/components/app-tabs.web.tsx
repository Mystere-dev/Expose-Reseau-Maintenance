import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

import { MaxContentWidth, Spacing } from '@/constants/theme';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="home-outline">Accueil</TabButton>
          </TabTrigger>
          <TabTrigger name="equipment" href="/equipment" asChild>
            <TabButton icon="desktop-tower-monitor">Parc</TabButton>
          </TabTrigger>
          <TabTrigger name="interventions" href="/interventions" asChild>
            <TabButton icon="tools">Interventions</TabButton>
          </TabTrigger>
          <TabTrigger name="planning" href="/planning" asChild>
            <TabButton icon="calendar-clock">Planning</TabButton>
          </TabTrigger>
          <TabTrigger name="explore" href="/explore" asChild>
            <TabButton icon="account-group-outline">Équipe</TabButton>
          </TabTrigger>
          <TabTrigger name="connectivity" href="/connectivity" asChild>
            <TabButton icon="map-marker-radius-outline">Réseau</TabButton>
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton icon="account-circle-outline">Profil</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({
  children,
  isFocused,
  icon,
  ...props
}: Omit<TabTriggerSlotProps, 'ref'> & { icon?: ComponentProps<typeof MaterialCommunityIcons>['name'] }) {
  return (
    <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView
        type={isFocused ? 'backgroundSelected' : 'backgroundElement'}
        style={styles.tabButtonView}>
        {icon ? (
          <MaterialCommunityIcons
            name={icon}
            size={18}
            color={isFocused ? '#176B63' : '#697784'}
          />
        ) : null}
        <ThemedText type="small" themeColor={isFocused ? 'text' : 'textSecondary'}>
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={styles.tabListContainer}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        {props.children}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    width: '100%',
    padding: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.five,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: Spacing.one,
    maxWidth: MaxContentWidth,
    width: '100%',
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    flex: 1,
    minHeight: 52,
    minWidth: 0,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
});
