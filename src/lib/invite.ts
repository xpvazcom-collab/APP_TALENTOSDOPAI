import * as Clipboard from 'expo-clipboard';
import { openUrl } from './format';
import { appLinkHttps, fillTemplate, firstName, inviteLinkHttps, TEMPLATES } from './messages';

/** Código aguardando quem abriu um link de convite antes de entrar (ex.: talentosdopai://convite/ABCD2345). */
let pendingInviteCode: string | null = null;
export const setPendingInvite = (code: string | null) => {
  pendingInviteCode = code ? normalizeCode(code) : null;
};
export const takePendingInvite = () => pendingInviteCode;

/** "abcd-2345" → "ABCD2345" */
export const normalizeCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** "ABCD2345" → "ABCD-2345" (mais fácil de ditar e digitar) */
export const formatCode = (v: string) => {
  const c = normalizeCode(v);
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
};

/**
 * Acha o código de convite em qualquer texto colado: a mensagem inteira do WhatsApp, o link
 * (…/convite/?c=ABCD2345) ou só o código (ABCD-2345). Devolve "ABCD2345" ou null.
 */
export function extractInviteCode(text: string): string | null {
  const t = (text ?? '').toUpperCase();
  const fromLink = /[?&]C=([A-Z0-9]{6,12})\b/.exec(t) ?? /CONVITE\/([A-Z0-9]{6,12})\b/.exec(t);
  if (fromLink) return fromLink[1];
  const dashed = /\b([A-Z0-9]{4})-([A-Z0-9]{4,5})\b/.exec(t);
  if (dashed) return dashed[1] + dashed[2];
  const plain = normalizeCode(t);
  return plain.length >= 3 && plain.length <= 12 ? plain : null;
}

export async function readClipboard() {
  try {
    return await Clipboard.getStringAsync({});
  } catch {
    return '';
  }
}

export const inviteLink = (code: string) => `talentosdopai://convite/${normalizeCode(code)}`;

/** Mensagem do convite (texto padrão ou o que o administrador geral salvou), com links clicáveis no WhatsApp. */
export function inviteMessage({
  template,
  code,
  inviterName,
  inviteeName,
}: {
  template?: string;
  code: string;
  inviterName?: string | null;
  inviteeName?: string | null;
}) {
  return fillTemplate(template ?? TEMPLATES.convite.body, {
    nome_convidado: inviteeName?.trim().split(' ')[0],
    meu_nome: firstName(inviterName),
    codigo: formatCode(code),
    link_convite: inviteLinkHttps(normalizeCode(code)),
    link_app: appLinkHttps(),
  });
}

export function shareOnWhatsApp(message: string) {
  return openUrl(`https://wa.me/?text=${encodeURIComponent(message)}`);
}

export async function copyText(text: string) {
  try {
    return await Clipboard.setStringAsync(text);
  } catch {
    return false;
  }
}
