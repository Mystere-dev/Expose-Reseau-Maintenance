import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ErrorMessage,
  PrimaryButton,
  SecondaryButton,
} from '@/components/maintenance-ui';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { mediaExists, persistMedia } from '@/services/media-storage';

export function CameraCaptureModal({
  visible,
  onClose,
  onCaptured,
}: {
  visible: boolean;
  onClose: () => void;
  onCaptured: (uri: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const close = () => {
    setCapturedUri(null);
    setError(null);
    setReady(false);
    onClose();
  };

  const takePhoto = async () => {
    setError(null);
    try {
      const picture = await cameraRef.current?.takePictureAsync({ quality: 0.8 });
      if (!picture?.uri) {
        throw new Error('La caméra n’a retourné aucune image.');
      }
      setCapturedUri(picture.uri);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'La photo n’a pas pu être prise.');
    }
  };

  const savePhoto = async () => {
    if (!capturedUri) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const permanentUri = await persistMedia(capturedUri, 'photos');
      onCaptured(permanentUri);
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'La photo n’a pas pu être conservée.');
    } finally {
      setSaving(false);
    }
  };

  if (!visible) {
    return null;
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <ThemedView style={[styles.cameraScreen, { paddingTop: Math.max(insets.top, 24), paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.cameraHeader}>
          <ThemedText type="subtitle">Photo de maintenance</ThemedText>
          <SecondaryButton label="Fermer" onPress={close} />
        </View>
        {Platform.OS === 'web' ? (
          <ErrorMessage>La capture avec enregistrement local est disponible dans l’application mobile.</ErrorMessage>
        ) : !permission ? (
          <ThemedText>Chargement de la permission caméra…</ThemedText>
        ) : !permission.granted ? (
          <View style={styles.gap}>
            <ThemedText>Autorisez la caméra pour joindre une photo à l’intervention.</ThemedText>
            <PrimaryButton label="Autoriser la caméra" onPress={() => void requestPermission()} />
            {permission.canAskAgain === false ? (
              <ThemedText type="small" themeColor="textSecondary">
                La permission est bloquée dans les réglages de l’appareil.
              </ThemedText>
            ) : null}
          </View>
        ) : capturedUri ? (
          <View style={styles.previewContainer}>
            <Image source={{ uri: capturedUri }} style={styles.preview} resizeMode="contain" />
            {error ? <ErrorMessage>{error}</ErrorMessage> : null}
            <PrimaryButton label="Utiliser cette photo" loading={saving} onPress={() => void savePhoto()} />
            <SecondaryButton label="Reprendre la photo" onPress={() => setCapturedUri(null)} />
          </View>
        ) : (
          <>
            <CameraView
              ref={cameraRef}
              style={styles.camera}
              facing="back"
              onCameraReady={() => setReady(true)}
              onMountError={(event) => setError(event.message)}
            />
            {error ? <ErrorMessage>{error}</ErrorMessage> : null}
            <PrimaryButton label="Prendre une photo" disabled={!ready} onPress={() => void takePhoto()} />
          </>
        )}
      </ThemedView>
    </Modal>
  );
}

export function MediaPreview({
  uri,
  label,
}: {
  uri: string | null | undefined;
  label: string;
}) {
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    if (!uri) {
      return;
    }
    let active = true;
    Promise.resolve().then(() => mediaExists(uri)).then((result) => {
      if (active) {
        setAvailable(result);
      }
    });
    return () => {
      active = false;
    };
  }, [uri]);

  if (!uri) {
    return null;
  }
  if (available === null) {
    return <ThemedText type="small" themeColor="textSecondary">Vérification du fichier {label.toLowerCase()}…</ThemedText>;
  }
  if (!available) {
    return <ThemedText type="small">Fichier {label.toLowerCase()} introuvable.</ThemedText>;
  }
  return (
    <View style={styles.mediaPreview}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <Image source={{ uri }} style={styles.thumbnail} resizeMode="cover" />
    </View>
  );
}

export function VoiceMemoControl({
  uri,
  onChange,
  onRecordingChange,
}: {
  uri: string | null | undefined;
  onChange: (uri: string | null) => void;
  onRecordingChange: (recording: boolean) => void;
}) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recordingState = useAudioRecorderState(recorder);
  const player = useAudioPlayer(uri ?? null);
  const playerStatus = useAudioPlayerStatus(player);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recordingBusy, setRecordingBusy] = useState(false);
  const recordingLock = useRef(false);

  useEffect(() => {
    if (!uri) {
      return;
    }
    let active = true;
    Promise.resolve().then(() => mediaExists(uri)).then((result) => {
      if (active) {
        setAvailable(result);
      }
    });
    return () => {
      active = false;
    };
  }, [uri]);

  const toggleRecording = async () => {
    if (recordingLock.current) {
      return;
    }
    recordingLock.current = true;
    setRecordingBusy(true);
    setError(null);
    try {
      if (recordingState.isRecording) {
        let stopped = false;
        try {
          await recorder.stop();
          stopped = true;
          if (!recorder.uri) {
            throw new Error('Aucun fichier audio n’a été créé.');
          }
          onChange(await persistMedia(recorder.uri, 'audio'));
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : 'Le mémo vocal a échoué.');
        } finally {
          if (stopped) {
            try {
              await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
            } catch (cause) {
              setError(
                `Le mémo a été arrêté, mais le mode audio n’a pas pu être réinitialisé: ${
                  cause instanceof Error ? cause.message : 'erreur inconnue'
                }`
              );
            } finally {
              onRecordingChange(false);
            }
          }
        }
        return;
      }

      let audioModeEnabled = false;
      try {
        if (Platform.OS === 'web') {
          throw new Error('L’enregistrement persistant est disponible dans l’application mobile.');
        }
        const permission = await requestRecordingPermissionsAsync();
        if (!permission.granted) {
          throw new Error('Permission du microphone refusée.');
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        audioModeEnabled = true;
        await recorder.prepareToRecordAsync();
        recorder.record();
        onRecordingChange(true);
      } catch (cause) {
        if (audioModeEnabled) {
          try {
            await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
          } catch (resetCause) {
            setError(
              `${cause instanceof Error ? cause.message : 'Le mémo vocal a échoué.'} Le mode audio n’a pas pu être réinitialisé: ${
                resetCause instanceof Error ? resetCause.message : 'erreur inconnue'
              }`
            );
            onRecordingChange(false);
            return;
          }
        }
        setError(cause instanceof Error ? cause.message : 'Le mémo vocal a échoué.');
        onRecordingChange(false);
      }
    } finally {
      recordingLock.current = false;
      setRecordingBusy(false);
    }
  };

  const playbackProgress =
    playerStatus.duration > 0
      ? Math.min((playerStatus.currentTime / playerStatus.duration) * 100, 100)
      : 0;

  return (
    <View style={styles.gap}>
      <ThemedText type="smallBold">Mémo vocal (facultatif)</ThemedText>
      <PrimaryButton
        label={recordingState.isRecording ? 'Arrêter et conserver le mémo' : 'Démarrer un mémo vocal'}
        loading={recordingBusy}
        disabled={recordingBusy}
        onPress={() => void toggleRecording()}
      />
      {recordingState.isRecording ? (
        <ThemedView type="backgroundElement" style={styles.recordingCard}>
          <ThemedText type="smallBold" style={styles.recordingText}>Enregistrement en cours</ThemedText>
          <ThemedText type="subtitle">
            {formatDuration(recordingState.durationMillis / 1000)}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Appuyez sur « Arrêter et conserver le mémo » pour terminer.
          </ThemedText>
        </ThemedView>
      ) : null}
      {uri && available ? (
        <View style={styles.gap}>
          <ThemedText type="small">
            {formatDuration(playerStatus.currentTime)} / {formatDuration(playerStatus.duration)}
          </ThemedText>
          <View
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(playbackProgress) }}
            style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${playbackProgress}%` }]} />
          </View>
          <View style={styles.audioActions}>
            <SecondaryButton
              label={playerStatus.playing ? 'Mettre en pause' : 'Lire le mémo'}
              onPress={() => {
                if (playerStatus.playing) {
                  player.pause();
                } else {
                  player.seekTo(0);
                  player.play();
                }
              }}
            />
            <SecondaryButton label="Retirer" destructive onPress={() => onChange(null)} />
          </View>
        </View>
      ) : uri && available === false ? (
        <ThemedText type="small">Le fichier audio associé est introuvable.</ThemedText>
      ) : null}
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <ThemedText type="small" themeColor="textSecondary">
        L’audio est enregistré localement; aucune transcription automatique n’est effectuée.
      </ThemedText>
    </View>
  );
}

function formatDuration(seconds: number) {
  const totalSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const remainingSeconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
}

export function AudioMemoPlayer({ uri }: { uri: string | null | undefined }) {
  const player = useAudioPlayer(uri ?? null);
  const status = useAudioPlayerStatus(player);
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    if (!uri) {
      return;
    }
    let active = true;
    Promise.resolve().then(() => mediaExists(uri)).then((result) => {
      if (active) {
        setAvailable(result);
      }
    });
    return () => {
      active = false;
    };
  }, [uri]);

  if (!uri) {
    return null;
  }
  if (available === false) {
    return <ThemedText type="small">Fichier audio introuvable.</ThemedText>;
  }
  if (!available) {
    return <ThemedText type="small" themeColor="textSecondary">Vérification du mémo vocal…</ThemedText>;
  }
  return (
    <SecondaryButton
      label={status.playing ? 'Mettre en pause' : 'Lire le mémo vocal'}
      onPress={() => {
        if (status.playing) {
          player.pause();
        } else {
          player.seekTo(0);
          player.play();
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  cameraScreen: {
    flex: 1,
    padding: 18,
    paddingTop: 32,
    gap: 14,
  },
  cameraHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  camera: {
    flex: 1,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#101820',
  },
  previewContainer: {
    flex: 1,
    gap: 12,
  },
  preview: {
    flex: 1,
    minHeight: 240,
    backgroundColor: '#101820',
    borderRadius: 18,
  },
  gap: {
    gap: 10,
  },
  mediaPreview: {
    gap: 6,
  },
  thumbnail: {
    width: 92,
    height: 72,
    borderRadius: 10,
  },
  audioActions: {
    flexDirection: 'row',
    gap: 8,
  },
  recordingCard: {
    gap: 6,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  progressTrack: {
    height: 6,
    overflow: 'hidden',
    borderRadius: 3,
    backgroundColor: '#D5DFE3',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#176B63',
  },
  recordingText: {
    color: '#B42318',
  },
});
