import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { BrandMark } from '../components/BrandMark';
import { Button, Field } from '../components/ui';
import { useAuth } from '../lib/auth';
import { extractInviteCode, formatCode, normalizeCode, readClipboard, setPendingInvite, takePendingInvite } from '../lib/invite';
import { TERMS_VERSION } from '../lib/legal';
import { checkAge, recordAge } from '../lib/age';
import { AcceptBoxes, acceptanceComplete, EMPTY_ACCEPTANCE, saveAcceptance, type Acceptance } from '../components/AcceptBoxes';
import { firstBlockedReason } from '../lib/moderation';
import { SHOW_DEMO_HINTS, supabase } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';

type Mode = 'join' | 'guest';

/** "Quase lá": a pessoa diz o nome (e, se recebeu, o código do convite) e aceita os Termos. */
export default function JoinPlatform() {
  const c = useColors();
  const { refreshMember, signOut, member } = useAuth();
  const router = useRouter();
  const pending = takePendingInvite();
  const [mode, setMode] = useState<Mode>(pending ? 'guest' : 'join');
  const [name, setName] = useState(member?.full_name ?? '');
  const [code, setCode] = useState(pending ? formatCode(pending) : '');
  const [acc, setAcc] = useState<Acceptance>(EMPTY_ACCEPTANCE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function switchMode(m: Mode) {
    setMode(m);
    setError('');
  }

  /** Cola do WhatsApp: aceita a mensagem inteira, o link ou só o código. */
  async function pasteInvite() {
    const found = extractInviteCode(await readClipboard());
    if (found) {
      setCode(formatCode(found));
      setError('');
    } else {
      setError('Não encontramos um código. Copie a mensagem do convite no WhatsApp e toque em Colar de novo, ou digite o código.');
    }
  }

  async function join() {
    if (name.trim().length < 2) return setError('Digite seu nome.');
    const bad = firstBlockedReason(name);
    if (bad) return setError(bad);
    if (mode === 'guest' && normalizeCode(code).length < 3) return setError('Digite o código do convite.');
    if (!acceptanceComplete(acc)) return setError('Para continuar, marque as três confirmações obrigatórias (Termos, Política e idade).');
    setLoading(true);
    setError('');
    // ECA Digital: pergunta a faixa de idade ao sistema do celular (Apple/Google) antes de criar o cadastro
    const age = await checkAge();
    if (age.status === 'minor') {
      setLoading(false);
      return setError('O Talentos do Pai é para maiores de 18 anos. O sistema do seu celular informou uma idade menor.');
    }
    if (age.needsPlayVerification) {
      setLoading(false);
      return setError('O Google pede que você confirme a sua idade na Play Store antes de continuar. Abra a Play Store, confirme e volte aqui.');
    }
    const { error: err } =
      mode === 'join'
        ? await supabase.rpc('join_platform', { p_full_name: name.trim() })
        : await supabase.rpc('join_by_invite', { p_code: normalizeCode(code), p_full_name: name.trim() });
    if (err) {
      setLoading(false);
      const msg = err.message;
      setError(
        msg.includes('já foi usado')
          ? 'Este convite já foi usado. Peça um novo convite a quem indicou você.'
          : msg.includes('inválido') || msg.includes('vencido')
            ? 'Convite inválido ou vencido. Confira o código ou peça um novo.'
            : msg.includes('Revise')
              ? msg
              : 'Não foi possível concluir o cadastro. Tente de novo.'
      );
      return;
    }
    await saveAcceptance(acc);
    await recordAge(age);
    setPendingInvite(null);
    await refreshMember();
    setLoading(false);
    router.replace('/aguardando');
  }

  const Choice = ({ value, icon, title, text }: { value: Mode; icon: 'sparkles-outline' | 'mail-open-outline'; title: string; text: string }) => {
    const on = mode === value;
    return (
      <Pressable
        onPress={() => switchMode(value)}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        style={[styles.choice, { borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSoft : c.card }]}
      >
        <Ionicons name={icon} size={24} color={on ? c.accent : c.textMuted} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{title}</Text>
          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{text}</Text>
        </View>
        <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? c.accent : c.textMuted} />
      </Pressable>
    );
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(3), gap: space(3) }} keyboardShouldPersistTaps="handled">
        <BrandMark size={72} />
        <View style={{ gap: space(1) }}>
          <Text style={[type.title, { color: c.text }]}>Quase lá</Text>
          <Text style={[type.body, { color: c.textMuted }]}>
            {mode === 'join'
              ? 'Diga seu nome. O administrador vai confirmar sua entrada e você recebe as boas-vindas pelo WhatsApp.'
              : 'Alguém de confiança indicou você. Digite seu nome e cole o convite que chegou no WhatsApp.'}
          </Text>
        </View>

        <View style={{ gap: space(1) }}>
          <Text style={[type.caption, { color: c.text }]}>Como você chegou aqui?</Text>
          <Choice
            value="join"
            icon="sparkles-outline"
            title="Quero fazer parte!"
            text="Quero prosperar, criar conexões e colocar meus talentos em ação. Meu lugar é aqui."
          />
          <Choice value="guest" icon="mail-open-outline" title="Recebi um convite" text="Alguém me mandou um convite pelo WhatsApp com um código." />
        </View>

        <Field label="Seu nome" required placeholder="Ex.: Maria Souza" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
        {mode === 'guest' && (
          <>
            <Field
              label="Código do convite"
              required
              placeholder="Ex.: ABCD-2345"
              autoCapitalize="characters"
              autoCorrect={false}
              value={code}
              onChangeText={(v) => setCode(formatCode(v.length > 9 ? extractInviteCode(v) ?? v : v))}
              help={SHOW_DEMO_HINTS ? 'Demonstração: use o convite AMIGO2026.' : 'Está na mensagem que você recebeu (ex.: K7M2-Q9XA). Vale por 30 dias.'}
            />
            <Button title="Colar o convite do WhatsApp" icon="clipboard-outline" variant="secondary" onPress={pasteInvite} />
          </>
        )}

        <AcceptBoxes value={acc} onChange={setAcc} />
        {!!error && <Text style={[type.caption, { color: c.danger }]}>{error}</Text>}

        <Button title={mode === 'join' ? 'Quero fazer parte' : 'Entrar como convidado'} onPress={join} loading={loading} />
        <Button title="Sair" variant="ghost" onPress={signOut} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  choice: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.75), borderRadius: radius.md, borderWidth: 1.5 },
  terms: { flexDirection: 'row', gap: space(1.5), padding: space(2), borderRadius: radius.md, alignItems: 'center', borderWidth: 1.5 },
});
