import { useEffect } from 'react';
import { AppState } from 'react-native';
import { supabase } from './supabase';

/**
 * REGISTROS DE ACESSO (Marco Civil da Internet, art. 15): o banco guarda IP, data e hora de cada uso do app,
 * por 6 meses. Não é só o login: registra a abertura, cada volta ao app e, enquanto ele está aberto,
 * a cada 10 minutos (o banco não repete o mesmo IP e a mesma sessão em menos de 5 minutos).
 * Ninguém do app lê esses registros; só o administrador geral, com motivo, e fica no histórico.
 */
export function logAccess(event: string) {
  supabase.rpc('log_access', { p_event: event }).then(
    () => {},
    () => {}
  );
}

export function useAccessLog(active: boolean) {
  useEffect(() => {
    if (!active) return;
    logAccess('abertura');
    let timer: ReturnType<typeof setInterval> | null = setInterval(() => logAccess('uso'), 10 * 60 * 1000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        logAccess('retorno');
        if (!timer) timer = setInterval(() => logAccess('uso'), 10 * 60 * 1000);
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    });
    return () => {
      sub.remove();
      if (timer) clearInterval(timer);
    };
  }, [active]);
}
