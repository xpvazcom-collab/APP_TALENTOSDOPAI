import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { PageTop } from '../components/HeaderLogo';
import { Button, Field } from '../components/ui';
import { showAlert } from '../lib/alert';
import { APPEAL_TITLE, type AppealKind } from '../lib/appeal';
import { supabase } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';

/** Pedir revisão humana de uma decisão automática ou da equipe (LGPD, art. 20). */
export default function Contestar() {
  const c = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string; ref?: string; content?: string }>();
  const kind = (params.kind && params.kind in APPEAL_TITLE ? params.kind : 'outro') as AppealKind;
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  async function send() {
    if (message.trim().length < 5) return showAlert('Explique o pedido', 'Escreva em poucas palavras por que a decisão deve ser revista.');
    setSending(true);
    const { data, error } = await supabase.rpc('submit_appeal', {
      p_kind: kind,
      p_message: message.trim(),
      p_ref: params.ref || null,
      p_content: params.content || null,
    });
    setSending(false);
    if (error) return showAlert('Não foi possível enviar', error.message);
    showAlert(
      'Pedido de revisão enviado',
      `Protocolo ${String(data ?? '')}. Um administrador vai analisar e a resposta aparece em Conta › Fale conosco.`,
      [{ text: 'OK', onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }]
    );
  }

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(2.5), gap: space(2), paddingBottom: space(6) }}>
      <PageTop />
      <Text style={[type.title, { color: c.text }]}>Pedir revisão</Text>
      <Text style={[type.body, { color: c.textMuted, lineHeight: 22 }]}>
        Decisões do robô de moderação e da equipe podem ser revistas por um administrador. Conte o que aconteceu; a resposta informa o motivo da decisão final.
      </Text>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.md, padding: space(1.75), gap: 4 }}>
        <Text style={[type.caption, { color: c.textMuted }]}>Assunto</Text>
        <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{APPEAL_TITLE[kind]}</Text>
        {!!params.content && (
          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]} numberOfLines={4}>
            {params.content}
          </Text>
        )}
      </View>
      <Field label="Por que a decisão deve ser revista?" value={message} onChangeText={setMessage} multiline maxLength={1000} placeholder="Ex.: a palavra barrada é o nome da minha rua." />
      <Button title="Enviar pedido de revisão" icon="send" loading={sending} onPress={send} />
    </ScrollView>
  );
}
