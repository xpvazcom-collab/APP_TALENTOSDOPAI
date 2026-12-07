import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import { supabase, type Feedback } from './supabase';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const FEEDBACK_KINDS: { key: Feedback['kind']; label: string; icon: IconName }[] = [
  { key: 'duvida', label: 'Dúvida', icon: 'help-circle-outline' },
  { key: 'sugestao', label: 'Sugestão', icon: 'bulb-outline' },
  { key: 'problema', label: 'Problema', icon: 'alert-circle-outline' },
  { key: 'elogio', label: 'Elogio', icon: 'heart-outline' },
  { key: 'outro', label: 'Outro', icon: 'chatbubble-outline' },
];

const listeners = new Set<() => void>();
export const notifyFeedbackChanged = () => listeners.forEach((l) => l());

/** Respostas da equipe que a pessoa ainda não viu (número na aba Conta). */
export function useUnseenReplies(userId?: string | null) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    const refresh = () =>
      supabase
        .from('feedback')
        .select('id, reply, reply_seen')
        .eq('user_id', userId)
        .then(({ data }) => {
          if (alive) setCount(((data as Feedback[]) ?? []).filter((f) => f.reply && !f.reply_seen).length);
        });
    refresh();
    listeners.add(refresh);
    const t = setInterval(refresh, 60000);
    return () => {
      alive = false;
      listeners.delete(refresh);
      clearInterval(t);
    };
  }, [userId]);
  return count;
}
