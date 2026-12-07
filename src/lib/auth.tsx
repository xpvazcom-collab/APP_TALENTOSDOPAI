import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { isAdminRole, isSuperAdminRole, MEMBER_COLS, supabase, type ChurchInfo, type Member } from './supabase';

type AuthState = {
  ready: boolean;
  session: Session | null;
  member: Member | null;
  churchName: string | null;
  churchInfo: ChurchInfo | null;
  isGuest: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  refreshMember: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [churchInfo, setChurchInfo] = useState<ChurchInfo | null>(null);

  const loadMember = useCallback(async (s: Session | null) => {
    if (!s) {
      setMember(null);
      setChurchInfo(null);
      return;
    }
    const { data } = await supabase.from('members').select(MEMBER_COLS).eq('user_id', s.user.id).maybeSingle();
    setMember((data as Member) ?? null);
    if (data) {
      const { data: info } = await supabase.rpc('my_church_info');
      setChurchInfo((info as ChurchInfo) ?? null);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadMember(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // fora do callback para não travar o cliente do Supabase
      setTimeout(() => loadMember(s), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadMember]);

  const refreshMember = useCallback(() => loadMember(session), [loadMember, session]);
  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider value={{
        ready,
        session,
        member,
        churchName: churchInfo?.name ?? null,
        churchInfo,
        isGuest: member?.kind === 'guest',
        isAdmin: isAdminRole(member),
        isSuperAdmin: isSuperAdminRole(member),
        refreshMember,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de AuthProvider');
  return ctx;
}
