import type { MediaKind } from './media-storage';

export async function persistMedia(_uri: string, _kind: MediaKind): Promise<string> {
  throw new Error('Le stockage des médias est disponible dans les applications mobiles.');
}

export function mediaExists(_uri: string) {
  return false;
}
