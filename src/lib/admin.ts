import { useEffect, useState } from 'react';
import { supabase } from './supabase';

/** Quantas coisas esperam o administrador: entradas, perfis, denúncias, pedidos e mensagens. */
export async function fetchPendingCount() {
  const [m, p, r, q, f] = await Promise.all([
    supabase.from('members').select('user_id').eq('status', 'pending'),
    supabase.from('professionals').select('id').eq('status', 'pending'),
    supabase.from('reports').select('id').eq('status', 'open'),
    supabase.from('removal_requests').select('id').eq('status', 'pending'),
    supabase.from('feedback').select('id').eq('status', 'open'),
  ]);
  return (m.data?.length ?? 0) + (p.data?.length ?? 0) + (r.data?.length ?? 0) + (q.data?.length ?? 0) + (f.data?.length ?? 0);
}

// avisa a aba quando o admin resolve algo, para o número atualizar na hora
const listeners = new Set<() => void>();
export const notifyAdminChanged = () => listeners.forEach((l) => l());

export function usePendingCount(enabled: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return;
    }
    let alive = true;
    const refresh = () => fetchPendingCount().then((n) => alive && setCount(n));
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
