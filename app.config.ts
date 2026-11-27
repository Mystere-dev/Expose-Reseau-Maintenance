import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  const iosGoogleMapsApiKey = process.env.GOOGLE_MAPS_IOS_API_KEY;
  const mapsPlugin: ExpoConfig['plugins'] = androidGoogleMapsApiKey || iosGoogleMapsApiKey
    ? [
        [
          'react-native-maps',
          {
            ...(androidGoogleMapsApiKey ? { androidGoogleMapsApiKey } : {}),
            ...(iosGoogleMapsApiKey ? { iosGoogleMapsApiKey } : {}),
          },
        ],
      ]
    : [];
  return {
    ...config,
    name: config.name ?? 'Maintenance Parc Informatique',
    slug: config.slug ?? 'maintenance-parc-informatique',
    version: config.version ?? '1.0.0',
    plugins: [...(config.plugins ?? []), ...mapsPlugin],
    extra: {
      ...config.extra,
      googleMaps: {
        androidConfigured: Boolean(androidGoogleMapsApiKey),
        iosConfigured: Boolean(iosGoogleMapsApiKey),
      },
    },
  };
};
