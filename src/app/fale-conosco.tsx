import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Chip, Field, SectionTitle } from '../components/ui';
import { showAlert } from '../lib/alert';
import { useAuth } from '../lib/auth';
import { AI_TEXT } from '../lib/legal';
import { askAssistant, ASSISTANT_GREETING, giveAssistantConsent, hasAssistantConsent, needsHuman, type ChatMsg } from '../lib/assistant';
import { FEEDBACK_KINDS, notifyFeedbackChanged } from '../lib/feedback';
import { supabase, type Feedback } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';

const when = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Assistente virtual 24h + mensagem para a equipe (com as respostas). */
export default function FaleConosco() {
  const c = useColors();
  const { member } = useAuth();
  // assistente virtual
  const [consent, setConsent] = useState<boolean | null>(null);
  const [chat, setChat] = useState<ChatMsg[]>([{ role: 'assistant', content: ASSISTANT_GREETING }]);
  const [question, setQuestion] = useState('');
  const [thinking, setThinking] = useState(false);
  useEffect(() => {
    hasAssistantConsent().then(setConsent);
  }, []);

  async function ask() {
    const q = question.trim();
    if (q.length < 2) return;
    const next: ChatMsg[] = [...chat, { role: 'user', content: q }];
    setChat(next);
    setQuestion('');
    setThinking(true);
    const reply = await askAssistant(next.filter((m, i) => i > 0));
    setThinking(false);
    setChat([...next, { role: 'assistant', content: reply }]);
  }

  /** Manda a conversa com o assistente para a equipe responder. */
  async function escalate() {
    const transcript = chat
      .slice(1)
      .map((m) => `${m.role === 'user' ? 'Eu' : 'Assistente'}: ${m.content}`)
      .join('\n')
      .slice(-950);
    if (!transcript) return showAlert('Escreva sua dúvida', 'Converse com o assistente ou use o formulário abaixo.');
    setSending(true);
    const { error } = await supabase.rpc('send_feedback', { p_message: `[Conversa com o assistente]\n${transcript}`, p_kind: needsHuman(transcript) ? 'problema' : 'duvida', p_target: 'church' });
    setSending(false);
    if (error) return showAlert('Não foi possível enviar', 'Tente de novo.');
    showAlert('Enviado para a equipe', 'O administrador vai ler a conversa e responder por aqui.');
    load();
  }
  const [target, setTarget] = useState<'church' | 'platform'>('church');
  const [kind, setKind] = useState<Feedback['kind']>('duvida');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [mine, setMine] = useState<Feedback[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from('feedback').select('*').eq('user_id', member?.user_id ?? '').order('created_at', { ascending: false });
    setMine((data as Feedback[]) ?? []);
    if ((data as Feedback[] | null)?.some((f) => f.reply && !f.reply_seen)) {
      await supabase.rpc('mark_feedback_seen');
      notifyFeedbackChanged();
    }
  }, [member?.user_id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function send() {
    if (message.trim().length < 3) return showAlert('Escreva a sua mensagem', 'Conte em poucas palavras o que você precisa.');
    setSending(true);
    const { error } = await supabase.rpc('send_feedback', { p_message: message.trim(), p_kind: kind, p_target: target });
    setSending(false);
    if (error) return showAlert('Não foi possível enviar', error.message.includes('Limite') ? 'Você já mandou muitas mensagens hoje. Tente amanhã.' : 'Tente de novo.');
    setMessage('');
    showAlert('Mensagem enviada', target === 'church' ? 'A equipe do Talentos do Pai vai ler e responder por aqui.' : 'O administrador geral vai ler e responder por aqui.');
    load();
  }

  const statusLabel = (f: Feedback) =>
    f.reply ? { text: 'Respondida', color: c.success } : f.status === 'closed' ? { text: 'Encerrada', color: c.textMuted } : { text: 'Aguardando resposta', color: c.goldText };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6), gap: space(2.5) }} keyboardShouldPersistTaps="handled">
        {/* assistente virtual 24h */}
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.gold }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="sparkles-outline" size={20} color={c.goldText} />
            <Text style={[type.body, { color: c.text, fontFamily: font.semibold, flex: 1 }]}>Assistente virtual · 24 horas</Text>
          </View>
          {consent === false ? (
            <View style={{ gap: space(1) }}>
              {/* Documento 06: aviso de uso de inteligência artificial */}
              {AI_TEXT.map((p, i) => (
                <Text key={i} style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>
                  {p}
                </Text>
              ))}
              <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>
                Fornecedor da inteligência artificial: Anthropic (Claude). O texto da conversa é enviado a ele só para gerar a resposta, sem o seu nome
                ou celular. Para falar com um administrador, use o formulário abaixo.
              </Text>
              <Button
                title="Iniciar atendimento"
                icon="chatbubbles-outline"
                variant="secondary"
                onPress={async () => {
                  await giveAssistantConsent();
                  supabase.rpc('record_consent', { p_kind: 'assistente', p_granted: true }).then(() => {}, () => {});
                  setConsent(true);
                }}
              />
            </View>
          ) : consent ? (
            <View style={{ gap: space(1) }}>
              {chat.map((m, i) => (
                <View
                  key={i}
                  style={[
                    styles.bubble,
                    m.role === 'user'
                      ? { alignSelf: 'flex-end', backgroundColor: c.accent }
                      : { alignSelf: 'flex-start', backgroundColor: c.surface },
                  ]}
                >
                  <Text style={[type.body, { fontSize: 15, lineHeight: 21, color: m.role === 'user' ? c.onAccent : c.text }]}>{m.content}</Text>
                </View>
              ))}
              {thinking && <Text style={[type.caption, { color: c.textMuted }]}>Digitando…</Text>}
              <Field label="Sua pergunta" value={question} onChangeText={setQuestion} placeholder="Ex.: Como publico meu perfil?" maxLength={500} returnKeyType="send" onSubmitEditing={ask} />
              <View style={{ flexDirection: 'row', gap: space(1.5) }}>
                <Button title="Perguntar" icon="send" onPress={ask} loading={thinking} style={{ flex: 1 }} />
                {chat.length > 1 && (
                  <Button
                    title="Enviar para a equipe"
                    variant={needsHuman(chat.map((m) => m.content).join(' ')) ? 'primary' : 'secondary'}
                    icon="people-outline"
                    onPress={escalate}
                    loading={sending}
                    style={{ flex: 1 }}
                  />
                )}
              </View>
            </View>
          ) : null}
        </View>

        <Text style={[type.body, { color: c.textMuted, fontSize: 15 }]}>
          Prefere escrever direto para a equipe? Mande uma sugestão, dúvida, problema ou elogio. A resposta aparece aqui embaixo.
        </Text>

        <View style={{ gap: space(1) }}>
          <SectionTitle>Para quem</SectionTitle>
          <View style={styles.wrap}>
            <Chip label="Equipe do Talentos do Pai" icon="people-outline" active={target === 'church'} onPress={() => setTarget('church')} />
            <Chip label="Só o administrador geral" icon="key-outline" active={target === 'platform'} onPress={() => setTarget('platform')} />
          </View>
        </View>

        <View style={{ gap: space(1) }}>
          <SectionTitle>Assunto</SectionTitle>
          <View style={styles.wrap}>
            {FEEDBACK_KINDS.map((k) => (
              <Chip key={k.key} label={k.label} icon={k.icon} active={kind === k.key} onPress={() => setKind(k.key)} />
            ))}
          </View>
        </View>

        <Field
          label="Mensagem"
          required
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={1000}
          placeholder={target === 'church' ? 'Ex.: Que tal uma categoria para artesanato?' : 'Ex.: Quero falar sobre um problema sério com um profissional.'}
          help={`${message.length}/1000`}
        />
        <Button title="Enviar mensagem" icon="paper-plane-outline" onPress={send} loading={sending} />

        {mine.length > 0 && (
          <View style={{ gap: space(1.5) }}>
            <SectionTitle>Suas mensagens</SectionTitle>
            {mine.map((f) => {
              const st = statusLabel(f);
              return (
                <View key={f.id} style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                  <View style={styles.rowBetween}>
                    <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                      {FEEDBACK_KINDS.find((k) => k.key === f.kind)?.label} · {f.target === 'church' ? 'Equipe' : 'Administrador geral'} · {when(f.created_at)}
                    </Text>
                  </View>
                  <Text style={[type.body, { color: c.text, fontSize: 15 }]}>{f.message}</Text>
                  <Text style={[type.caption, { color: st.color }]}>{st.text}</Text>
                  {!!f.reply && (
                    <View style={[styles.reply, { backgroundColor: c.accentSoft }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons name="chatbubble-ellipses-outline" size={15} color={c.accent} />
                        <Text style={[type.caption, { color: c.accent }]}>
                          {f.replied_by_name ?? 'Administração'}
                          {f.replied_at ? ` · ${when(f.replied_at)}` : ''}
                        </Text>
                      </View>
                      <Text style={[type.body, { color: c.text, fontSize: 15 }]}>{f.reply}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  card: { borderWidth: 1, borderRadius: radius.md, padding: space(2), gap: space(1) },
  reply: { borderRadius: radius.sm, padding: space(1.5), gap: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  bubble: { maxWidth: '88%', borderRadius: radius.md, paddingHorizontal: space(1.5), paddingVertical: space(1) },
});
