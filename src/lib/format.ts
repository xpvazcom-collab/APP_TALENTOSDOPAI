import { Linking, Platform } from 'react-native';

export const onlyDigits = (v: string) => v.replace(/\D/g, '');

/** Converte "(62) 99999-9999" em "+5562999999999" (padrão exigido pelo login por SMS). */
export function toE164(v: string) {
  const d = onlyDigits(v);
  if (d.startsWith('55') && d.length >= 12) return `+${d}`;
  return `+55${d}`;
}

/** Máscara (62) 99999-9999 enquanto digita. */
export function maskPhone(v: string) {
  let d = onlyDigits(v);
  if (d.startsWith('55') && d.length > 11) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const isValidPhone = (v: string) => {
  const d = onlyDigits(v).replace(/^55(?=\d{10,11}$)/, '');
  return d.length === 10 || d.length === 11;
};

export const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export function whatsappUrl(phone: string, name?: string, discountPct = 0) {
  const text = encodeURIComponent(
    `Olá${name ? `, ${name.split(' ')[0]}` : ''}! Encontrei seu contato no app Talentos do Pai` +
      (discountPct > 0 ? ` e vi que você oferece ${discountPct}% de desconto para quem vem de lá.` : '.')
  );
  return `https://wa.me/${onlyDigits(toE164(phone))}?text=${text}`;
}

export const instagramUrl = (handle: string) => `https://instagram.com/${handle.replace(/^@/, '').trim()}`;

export function normalizeUrl(v: string) {
  const t = v.trim();
  if (!t) return t;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

export async function openUrl(url: string) {
  try {
    // No navegador, um link de verdade é mais confiável que window.open (bloqueado em páginas embutidas)
    if (Platform.OS === 'web' && /^https?:/i.test(url) && typeof document !== 'undefined') {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    await Linking.openURL(url);
  } catch {
    // ignora: o usuário não tem o app ou o link é inválido
  }
}
