import { useEffect, useState } from 'react';
import { supabase, type PlatformSettings } from './supabase';

const EMPTY: PlatformSettings = {
  require_admin_mfa: true,
  auto_approve: true,
  welcome_video_url: null,
  bible_url: null,
  instagram: null,
  youtube: null,
  facebook: null,
  whatsapp: null,
  website: null,
};

let cache: PlatformSettings | null = null;
const listeners = new Set<(s: PlatformSettings) => void>();

export async function loadSettings(force = false) {
  if (cache && !force) return cache;
  const { data } = await supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle();
  cache = { ...EMPTY, ...((data as Partial<PlatformSettings>) ?? {}) };
  listeners.forEach((l) => l(cache!));
  return cache;
}

/** Links e opções da plataforma (vídeo de boas-vindas, Palavras do Pai, redes sociais), editados pelo administrador geral. */
export function usePlatformSettings() {
  const [s, setS] = useState<PlatformSettings>(cache ?? EMPTY);
  useEffect(() => {
    listeners.add(setS);
    loadSettings().then(setS).catch(() => {});
    return () => {
      listeners.delete(setS);
    };
  }, []);
  return s;
}

/** Redes sociais preenchidas, na ordem de exibição. */
export function socialLinks(s: PlatformSettings) {
  const out: { key: string; label: string; icon: 'logo-instagram' | 'logo-youtube' | 'logo-facebook' | 'logo-whatsapp' | 'globe-outline'; url: string }[] = [];
  const at = (v: string) => v.replace(/^@/, '');
  if (s.instagram) out.push({ key: 'ig', label: 'Instagram', icon: 'logo-instagram', url: s.instagram.startsWith('http') ? s.instagram : `https://instagram.com/${at(s.instagram)}` });
  if (s.youtube) out.push({ key: 'yt', label: 'YouTube', icon: 'logo-youtube', url: s.youtube.startsWith('http') ? s.youtube : `https://youtube.com/@${at(s.youtube)}` });
  if (s.facebook) out.push({ key: 'fb', label: 'Facebook', icon: 'logo-facebook', url: s.facebook.startsWith('http') ? s.facebook : `https://facebook.com/${at(s.facebook)}` });
  if (s.whatsapp) out.push({ key: 'wa', label: 'WhatsApp', icon: 'logo-whatsapp', url: s.whatsapp.startsWith('http') ? s.whatsapp : `https://wa.me/${s.whatsapp.replace(/\D/g, '')}` });
  if (s.website) out.push({ key: 'site', label: 'Site', icon: 'globe-outline', url: s.website.startsWith('http') ? s.website : `https://${s.website}` });
  return out;
}
