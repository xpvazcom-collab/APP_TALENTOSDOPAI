import { useEffect, useState } from 'react';
import { categoryLabel } from './constants';
import { supabase, type Member } from './supabase';

/** 'all' ou grupos separados por vírgula (ex.: 'admins,guests'). */
export type Audience = string;
export type AudienceGroup = 'admins' | 'members' | 'guests';

export type Announcement = {
  id: string;
  church_id: string | null;
  congregation_id: string | null;
  audience: Audience;
  category: string | null;
  sender_id: string | null;
  sender_name: string | null;
  title: string;
  body: string;
  recipients: number;
  created_at: string;
};

export const AUDIENCES: { key: AudienceGroup; label: string; icon: 'shield-checkmark-outline' | 'person-outline' | 'heart-outline' }[] = [
  { key: 'admins', label: 'Administradores', icon: 'shield-checkmark-outline' },
  { key: 'members', label: 'Membros', icon: 'person-outline' },
  { key: 'guests', label: 'Convidados', icon: 'heart-outline' },
];

const LABEL: Record<string, string> = { admins: 'Administradores', members: 'Membros', guests: 'Convidados', professionals: 'Profissionais' };

/** Junta os grupos escolhidos no formato do servidor ('all' quando são todos). */
export function audienceOf(groups: AudienceGroup[]): Audience {
  if (groups.length === 0) return '';
  if (groups.includes('members') && groups.includes('guests')) return 'all';   // administradores também são membros
  return [...groups].sort().join(',');
}

export const TITLE_MAX = 80;
export const BODY_MAX = 1000;

/** Quem pode enviar avisos: o administrador geral, e os auxiliares que ele liberou. */
export const canSendAnnouncements = (m?: Member | null) =>
  !!m && m.status === 'approved' && (m.role === 'super_admin' || (m.role === 'assistant' && !!m.can_message));

/** "Para: Membros e Convidados" — mostrado para quem enviou e para os administradores. */
export function audienceText(a: Pick<Announcement, 'audience' | 'category'>) {
  if (!a.audience || a.audience === 'all') return 'Todos';
  const names = a.audience.split(',').map((g) => (g === 'professionals' && a.category ? `Profissionais (${categoryLabel(a.category)})` : LABEL[g] ?? g));
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0];
}

/** O aviso é para esta pessoa? (o administrador geral vê todos, mas só os do grupo dele contam como novos) */
export function isForMe(a: Pick<Announcement, 'church_id' | 'congregation_id' | 'audience'>, m?: Member | null) {
  if (!m) return false;
  if (a.church_id && a.church_id !== m.church_id) return false;
  if (!a.audience || a.audience === 'all') return true;
  const g = a.audience.split(',');
  if (g.includes('professionals')) return true; // o servidor já filtrou
  return (
    (g.includes('admins') && (m.role === 'super_admin' || m.role === 'assistant')) ||
    (g.includes('members') && m.kind === 'member') ||
    (g.includes('guests') && m.kind === 'guest')
  );
}

/** Envia as notificações no celular (função do servidor). Na demonstração não faz nada. */
export async function pushAnnouncement(id: string) {
  try {
    const fn = (supabase as any).functions;
    if (fn?.invoke) await fn.invoke('enviar-aviso', { body: { id } });
  } catch {
    // o aviso já está salvo e aparece na caixa de Avisos, mesmo se a notificação falhar
  }
}

// avisa o sino quando algo muda, para o número atualizar na hora
const listeners = new Set<() => void>();
export const notifyAnnouncementsChanged = () => listeners.forEach((l) => l());

export function useUnreadAnnouncements(enabled: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return;
    }
    let alive = true;
    const refresh = () =>
      supabase.rpc('unread_announcements').then(({ data }) => {
        if (alive) setCount(typeof data === 'number' ? data : 0);
      });
    refresh();
    listeners.add(refresh);
    const t = setInterval(refresh, 60000);
    return () => {
      alive = false;
      listeners.delete(refresh);
      clearInterval(t);
    };
  }, [enabled]);
  return count;
}
