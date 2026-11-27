import { Directory, File, Paths } from 'expo-file-system';

export type MediaKind = 'photos' | 'audio';

export async function persistMedia(uri: string, kind: MediaKind) {
  const source = new File(uri);
  if (!source.exists) {
    throw new Error('Le fichier temporaire n’existe plus.');
  }

  const directory = new Directory(Paths.document, 'maintenance-media', kind);
  directory.create({ intermediates: true, idempotent: true });

  const sourcePath = uri.split(/[?#]/)[0];
  const extension = sourcePath.match(/\.([a-zA-Z0-9]{2,5})$/)?.[1]?.toLowerCase();
  const fallbackExtension = kind === 'photos' ? 'jpg' : 'm4a';
  const destination = new File(
    directory,
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension ?? fallbackExtension}`
  );
  await source.copy(destination);
  if (!destination.exists) {
    throw new Error('La copie persistante du média a échoué.');
  }
  return destination.uri;
}

export function mediaExists(uri: string) {
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}
