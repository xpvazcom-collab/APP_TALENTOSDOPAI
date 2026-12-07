import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { showAlert } from '../lib/alert';
import { copyText } from '../lib/invite';
import { IS_DEMO, supabase } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';
import { Button, Field, Notice } from './ui';

/**
 * Segundo fator do administrador (código de 6 números do Google Authenticator, Microsoft Authenticator etc.).
 * Usa o MFA do Supabase. Quando o administrador geral liga "Exigir segundo fator", os poderes de administração
 * só valem depois de confirmar o código nesta sessão.
 */
type Mfa = {
  listFactors: () => Promise<{ data: { totp: { id: string; status: string }[] } | null }>;
  enroll: (p: { factorType: 'totp'; friendlyName?: string }) => Promise<{ data: { id: string; totp: { qr_code: string; secret: string } } | null; error: { message: string } | null }>;
  challengeAndVerify: (p: { factorId: string; code: string }) => Promise<{ error: { message: string } | null }>;
  getAuthenticatorAssuranceLevel: () => Promise<{ data: { currentLevel: string | null } | null }>;
};
const mfa = (): Mfa | null => (IS_DEMO ? null : ((supabase.auth as unknown as { mfa?: Mfa }).mfa ?? null));

/** Nível da sessão: 'aal2' quando o código já foi confirmado. */
export async function sessionLevel() {
  const m = mfa();
  if (!m) return 'aal2';
  const { data } = await m.getAuthenticatorAssuranceLevel();
  return data?.currentLevel ?? 'aal1';
}

export function AdminMfa({ required, onVerified }: { required: boolean; onVerified?: () => void }) {
  const c = useColors();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [qr, setQr] = useState<{ svg: string; secret: string } | null>(null);
  const [level, setLevel] = useState<string>('aal1');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const m = mfa();
    if (!m) return setLevel('aal2');
    const { data } = await m.listFactors();
    const verified = data?.totp.find((f) => f.status === 'verified');
    setEnrolled(!!verified);
    if (verified) setFactorId(verified.id);
    setLevel(await sessionLevel());
  }

  useEffect(() => {
    refresh();
  }, []);

  async function start() {
    const m = mfa();
    if (!m) return;
    setBusy(true);
    const { data, error } = await m.enroll({ factorType: 'totp', friendlyName: 'Talentos do Pai' });
    setBusy(false);
    if (error || !data) return showAlert('Não foi possível', error?.message ?? 'Tente de novo.');
    setFactorId(data.id);
    setQr({ svg: data.totp.qr_code, secret: data.totp.secret });
  }

  async function verify() {
    const m = mfa();
    if (!m || !factorId) return;
    setBusy(true);
    const { error } = await m.challengeAndVerify({ factorId, code: code.replace(/\D/g, '') });
    setBusy(false);
    if (error) return showAlert('Código não confere', 'Confira o código de 6 números no aplicativo autenticador e tente de novo.');
    setCode('');
    setQr(null);
    await refresh();
    onVerified?.();
  }

  if (IS_DEMO) {
    return <Notice tone="info" icon="key-outline" text="Demonstração: o segundo fator funciona no app instalado, com o Google Authenticator." />;
  }

  if (enrolled && level === 'aal2') {
    return <Notice tone="success" icon="shield-checkmark-outline" text="Segundo fator ativo e confirmado nesta sessão." />;
  }

  return (
    <View style={{ gap: space(1.5), padding: space(2), borderRadius: radius.lg, backgroundColor: c.surface }}>
      <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>
        {enrolled ? 'Confirme o código do autenticador' : 'Ative o segundo fator de acesso'}
      </Text>
      <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
        {enrolled
          ? 'Abra o Google Authenticator (ou outro autenticador) e digite o código de 6 números do Talentos do Pai.'
          : 'Instale o Google Authenticator no celular, toque em Ativar, leia o QR code (ou copie a chave) e digite o código que aparecer.'}
        {required ? ' A administração só funciona depois deste passo.' : ''}
      </Text>
      {!enrolled && !qr && <Button title="Ativar segundo fator" icon="key-outline" onPress={start} loading={busy} />}
      {!!qr && (
        <View style={{ alignItems: 'center', gap: space(1) }}>
          <Image source={{ uri: qr.svg }} style={{ width: 180, height: 180, backgroundColor: '#fff' }} contentFit="contain" />
          <Button title="Copiar chave" variant="ghost" icon="copy-outline" onPress={() => copyText(qr.secret)} />
        </View>
      )}
      {(enrolled || !!qr) && (
        <>
          <Field label="Código de 6 números" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="000000" />
          <Button title="Confirmar" onPress={verify} loading={busy} />
        </>
      )}
    </View>
  );
}
