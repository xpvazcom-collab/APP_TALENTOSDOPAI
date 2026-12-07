import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'base64-arraybuffer';
import { Alert } from 'react-native';
import { supabase } from './supabase';

const BUCKET = 'profiles';

export type PickedImage = { uri: string; base64: string; width: number; height: number; originalWidth: number; originalHeight: number };

/**
 * Abre a galeria, deixa recortar e devolve a imagem já reduzida e comprimida.
 * kind 'photo' = quadrada 800 px; 'banner' = 1200 px de largura (proporção 3:1 no Android).
 */
export async function pickImage(kind: 'photo' | 'banner'): Promise<PickedImage | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Acesso às fotos', 'Permita o acesso às fotos nos Ajustes do iPhone para enviar imagens.');
    return null;
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: kind === 'photo' ? [1, 1] : [3, 1],
    quality: 1,
  });
  if (res.canceled || !res.assets?.[0]) return null;

  const width = kind === 'photo' ? 800 : 1200;
  const srcW = res.assets[0].width || width;
  const out = await manipulateAsync(res.assets[0].uri, srcW > width ? [{ resize: { width } }] : [], {
    compress: kind === 'photo' ? 0.7 : 0.65,
    format: SaveFormat.JPEG,
    base64: true,
  });
  if (!out.base64) return null;
  const a = res.assets[0];
  return { uri: out.uri, base64: out.base64, width: out.width, height: out.height, originalWidth: a.width ?? out.width, originalHeight: a.height ?? out.height };
}

/** Envia para a pasta do próprio usuário: {userId}/{nome}.jpg */
export async function uploadImage(userId: string, img: PickedImage, name: string) {
  const path = `${userId}/${name}-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, decode(img.base64), {
    contentType: 'image/jpeg',
    upsert: true,
  });
  if (error) throw error;
  return path;
}

export async function removeImages(paths: string[]) {
  const clean = paths.filter(Boolean);
  if (clean.length) await supabase.storage.from(BUCKET).remove(clean);
}

export async function listMyImages(userId: string) {
  const { data } = await supabase.storage.from(BUCKET).list(userId, { limit: 100 });
  return (data ?? []).map((f) => `${userId}/${f.name}`);
}

// URLs assinadas valem 1 hora; guardamos em memória para não pedir de novo a cada tela.
const cache = new Map<string, { url: string; exp: number }>();
const TTL = 60 * 60;

export async function signedUrls(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const now = Date.now() / 1000;
  const result: Record<string, string> = {};
  const missing: string[] = [];
  for (const p of new Set(paths.filter((x): x is string => !!x))) {
    const hit = cache.get(p);
    if (hit && hit.exp - 60 > now) result[p] = hit.url;
    else missing.push(p);
  }
  if (missing.length) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(missing, TTL);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) {
        cache.set(item.path, { url: item.signedUrl, exp: now + TTL });
        result[item.path] = item.signedUrl;
      }
    }
  }
  return result;
}

/** Pede ao robô (função moderar-imagem) para analisar as imagens novas. Sem o robô, elas esperam o administrador. */
export async function requestImageCheck() {
  try {
    const fn = (supabase as unknown as { functions?: { invoke: (n: string, o: object) => Promise<unknown> } }).functions;
    if (fn?.invoke) await fn.invoke('moderar-imagem', { body: {} });
  } catch {
    // a imagem continua na fila do administrador
  }
}
