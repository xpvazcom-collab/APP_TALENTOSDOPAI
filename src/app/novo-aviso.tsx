import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Chip, Field, Notice, SectionTitle } from '../components/ui';
import { showAlert } from '../lib/alert';
import {
  audienceOf,
  audienceText,
  AUDIENCES,
  BODY_MAX,
  canSendAnnouncements,
  notifyAnnouncementsChanged,
  pushAnnouncement,
  TITLE_MAX,
  type AudienceGroup,
} from '../lib/announcements';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';

export default function NovoAviso() {
  const c = useColors();
  const router = useRouter();
  const { member } = useAuth();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  // vem com os três grupos marcados (todos); toque para tirar ou pôr cada grupo
  const [groups, setGroups] = useState<AudienceGroup[]>(['admins', 'members', 'guests']);
  const [count, setCount] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const audience = audienceOf(groups);
  const args = { p_audience: audience, p_church: null, p_congregation: null, p_category: null };

  const toggle = (g: AudienceGroup) => setGroups((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]));

  // quantas pessoas vão receber, atualizado a cada escolha
  useEffect(() => {
    let alive = true;
    setCount(null);
    if (!audience) {
      setCount(0);
      return;
    }
    const t = setTimeout(async () => {
      const { data, error: err } = await supabase.rpc('count_announcement_recipients', args);
      if (alive) setCount(err ? 0 : Number(data ?? 0));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audience]);

  if (!canSendAnnouncements(member)) {
    return (
      <View style={{ flex: 1, padding: space(3), backgroundColor: c.bg }}>
        <Notice tone="info" icon="lock-closed-outline" text="Só o administrador geral e os auxiliares liberados por ele enviam avisos. Peça a liberação ao administrador geral." />
      </View>
    );
  }

  function send() {
    if (title.trim().length < 2) return setError('Escreva o título do aviso.');
    if (body.trim().length < 2) return setError('Escreva a mensagem.');
    if (!count) return setError('Nenhuma pessoa recebe com essas escolhas. Escolha pelo menos um grupo.');
    setError('');
    showAlert(`Enviar para ${count} ${count === 1 ? 'pessoa' : 'pessoas'}?`, 'Elas recebem uma notificação no celular e o aviso fica na caixa de Avisos. Depois de enviado, você pode apagar, mas não editar.', [
      { text: 'Revisar', style: 'cancel' },
      {
        text: 'Enviar',
        onPress: async () => {
          setSending(true);
          const { data, error: err } = await supabase.rpc('send_announcement', { p_title: title.trim(), p_body: body.trim(), ...args });
          if (err || !data) {
            setSending(false);
            return showAlert('Não foi possível enviar', err?.message ?? 'Tente de novo.');
          }
          await pushAnnouncement((data as { id: string }).id);
          setSending(false);
          notifyAnnouncementsChanged();
          showAlert('Aviso enviado', `Chegou para ${(data as { recipients: number }).recipients} pessoa(s).`);
          router.back();
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6), gap: space(3) }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: space(2) }}>
          <Field label="Título" required value={title} onChangeText={setTitle} maxLength={TITLE_MAX} placeholder="Ex.: Feira de talentos no sábado" />
          <Field
            label="Mensagem"
            required
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={BODY_MAX}
            placeholder="Escreva o aviso como você falaria com a pessoa."
            help={`${body.length}/${BODY_MAX}`}
          />
        </View>

        <View style={{ gap: space(1) }}>
          <SectionTitle>Para quem</SectionTitle>
          <View style={styles.wrap}>
            {AUDIENCES.map((a) => (
              <Chip key={a.key} label={a.label} icon={a.icon} active={groups.includes(a.key)} onPress={() => toggle(a.key)} />
            ))}
          </View>
        </View>

        <View style={[styles.summary, { backgroundColor: c.accentSoft, borderColor: c.border }]}>
          <Ionicons name="people-outline" size={22} color={c.accent} />
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>
              {count === null ? 'Contando…' : count === 0 ? 'Ninguém recebe com essas escolhas' : `Vai chegar para ${count} ${count === 1 ? 'pessoa' : 'pessoas'}`}
            </Text>
            <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
              {audience ? `${audienceText({ audience, category: null })} · só quem já foi aprovado` : 'Escolha pelo menos um grupo'}
            </Text>
          </View>
        </View>

        {!!error && <Text style={[type.caption, { color: c.danger }]}>{error}</Text>}
        <Button title="Enviar aviso" icon="paper-plane-outline" onPress={send} loading={sending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(2), borderRadius: radius.md, borderWidth: 1 },
});
