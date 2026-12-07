import { Redirect, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { setPendingInvite } from '../../lib/invite';

/**
 * Abre por link: talentosdopai://convite/ABCD2345
 * Guarda o código e segue para o login; a tela de entrada já vem com ele preenchido.
 */
export default function InviteLink() {
  const { codigo } = useLocalSearchParams<{ codigo: string }>();
  const { session, member } = useAuth();
  if (codigo) setPendingInvite(String(codigo));
  if (member) return <Redirect href="/" />;
  return <Redirect href={session ? '/entrar' : '/login'} />;
}
