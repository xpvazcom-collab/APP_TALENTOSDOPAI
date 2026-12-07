import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Field, Notice, SectionTitle } from '../components/ui';
import { showAlert } from '../lib/alert';
import { useAuth } from '../lib/auth';
import { copyText, formatCode, inviteMessage, shareOnWhatsApp } from '../lib/invite';
import { useTemplates } from '../lib/messages';
import { supabase, type Invite } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';

export default function Invites() {
  const c = useColors();
  const { member, isGuest } = useAuth();
  const template = useTemplates();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState<{ code: string; name: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('invites').select('*').eq('inviter_id', member?.user_id ?? '').order('created_at', { ascending: false });
    setInvites((data as Invite[]) ?? []);
  }, [member?.user_id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const message = (code: string, inviteeName?: string | null) =>
    inviteMessage({ template: template('convite'), code, inviterName: member?.full_name, inviteeName });

  async function create() {
    setCreating(true);
    const { data, error } = await supabase.rpc('create_invite', { p_name: name.trim() || null });
    setCreating(false);
    if (error || !data) {
      showAlert('Não foi possível criar', error?.message.includes('Limite') ? 'Você já tem 10 convites em aberto. Cancele algum ou espere serem usados.' : 'Tente de novo.');
      return;
    }
    setFresh({ code: String(data), name: name.trim() });
    setName('');
    setCopied(false);
    load();
  }

  async function copy(code: string, inviteeName?: string | null) {
    const ok = await copyText(message(code, inviteeName));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } else {
      showAlert('Copie o código', `Não foi possível copiar automaticamente. O código é ${formatCode(code)}.`);
    }
  }

  function revoke(i: Invite) {
    showAlert('Cancelar este convite?', 'O código deixa de funcionar.', [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Cancelar convite',
        style: 'destructive',
        onPress: async () => {
          await supabase.rpc('revoke_invite', { p_id: i.id });
          if (fresh?.code === i.code) setFresh(null);
          load();
        },
      },
    ]);
  }

  const status = (i: Invite) =>
    i.used_by
      ? { label: 'Aceito', color: c.success, icon: 'checkmark-circle' as const }
      : i.revoked
        ? { label: 'Cancelado', color: c.textMuted, icon: 'close-circle-outline' as const }
        : new Date(i.expires_at) < new Date()
          ? { label: 'Vencido', color: c.textMuted, icon: 'time-outline' as const }
          : { label: `Vale até ${new Date(i.expires_at).toLocaleDateString('pt-BR')}`, color: c.goldText, icon: 'hourglass-outline' as const };

  if (isGuest) {
    return (
      <View style={{ flex: 1, padding: space(3), backgroundColor: c.bg }}>
        <Notice tone="info" icon="information-circle-outline" text="Os convites são feitos pelos membros." />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(2.5), gap: space(3), paddingBottom: space(6) }} keyboardShouldPersistTaps="handled">
        <View style={[styles.hero, { backgroundColor: c.accentSoft }]}>
          <Ionicons name="heart-circle-outline" size={30} color={c.accent} />
          <Text style={[type.body, { color: c.text, fontFamily: 'Fraunces_600SemiBold', fontSize: 19 }]}>Indique alguém de confiança</Text>
          <Text style={[type.body, { color: c.textMuted, fontSize: 15, lineHeight: 22 }]}>
            Convide um amigo, vizinho ou colega de confiança. Ele poderá encontrar os profissionais da comunidade. Quanto mais amigos você
            indicar, mais perto fica do presente surpresa do mês. Cada convite vale para uma pessoa, por 30 dias.
          </Text>
        </View>

        {fresh ? (
          <View style={[styles.codeCard, { backgroundColor: c.card, borderColor: c.gold }]}>
            <Text style={[type.caption, { color: c.textMuted }]}>{fresh.name ? `Convite para ${fresh.name}` : 'Seu convite'}</Text>
            <Text selectable style={[styles.code, { color: c.text }]} accessibilityLabel={`Código ${fresh.code.split('').join(' ')}`}>
              {formatCode(fresh.code)}
            </Text>
            <Button title="Enviar pelo WhatsApp" icon="logo-whatsapp" color={c.whatsapp} onPress={() => shareOnWhatsApp(message(fresh.code, fresh.name))} />
            <Button title={copied ? 'Mensagem copiada' : 'Copiar mensagem'} icon={copied ? 'checkmark' : 'copy-outline'} variant="secondary" onPress={() => copy(fresh.code, fresh.name)} />
            <Pressable onPress={() => setFresh(null)} hitSlop={10} style={{ alignSelf: 'center' }}>
              <Text style={[type.caption, { color: c.accent }]}>Criar outro convite</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: space(1.5) }}>
            <Field label="Nome de quem você vai convidar" value={name} onChangeText={setName} placeholder="Ex.: Carlos (opcional)" help="Ajuda você a lembrar para quem mandou." />
            <Button title="Criar convite" icon="mail-outline" onPress={create} loading={creating} />
          </View>
        )}

        <View style={{ gap: space(1) }}>
          <SectionTitle>Meus convites ({invites.length})</SectionTitle>
          {invites.length === 0 && <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Você ainda não convidou ninguém.</Text>}
          {invites.map((i) => {
            const st = status(i);
            const open = !i.used_by && !i.revoked && new Date(i.expires_at) > new Date();
            return (
              <View key={i.id} style={[styles.row, { borderBottomColor: c.border }]}>
                <Ionicons name={st.icon} size={20} color={st.color} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[type.body, { color: c.text, fontSize: 15 }]}>
                    {i.invitee_name || 'Sem nome'} · <Text style={{ fontFamily: font.semibold }}>{formatCode(i.code)}</Text>
                  </Text>
                  <Text style={[type.caption, { color: st.color }]}>{st.label}</Text>
                </View>
                {open && (
                  <>
                    <Pressable onPress={() => shareOnWhatsApp(message(i.code, i.invitee_name))} hitSlop={8} accessibilityLabel="Reenviar pelo WhatsApp">
                      <Ionicons name="logo-whatsapp" size={22} color={c.whatsapp} />
                    </Pressable>
                    <Pressable onPress={() => revoke(i)} hitSlop={8} accessibilityLabel="Cancelar convite">
                      <Ionicons name="close" size={22} color={c.textMuted} />
                    </Pressable>
                  </>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space(2.5), gap: space(1) },
  codeCard: { borderRadius: radius.lg, borderWidth: 1.5, padding: space(2.5), gap: space(1.5), alignItems: 'stretch' },
  code: { fontFamily: 'Montserrat_700Bold', fontSize: 32, letterSpacing: 3, textAlign: 'center', marginVertical: space(1) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingVertical: space(1.25), borderBottomWidth: StyleSheet.hairlineWidth },
});
