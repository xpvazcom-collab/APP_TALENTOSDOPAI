import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Field, Notice, SectionTitle } from '../components/ui';
import { showAlert } from '../lib/alert';
import { useAuth } from '../lib/auth';
import { appLinkHttps, fillTemplate, inviteLinkHttps, TEMPLATES, type TemplateKey } from '../lib/messages';
import { supabase } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';

const KEYS = Object.keys(TEMPLATES) as TemplateKey[];

/** Exemplo usado na prévia. */
const SAMPLE = {
  nome_convidado: 'Ana',
  meu_nome: 'Silvano',
  codigo: 'K7M2-Q9XA',
  link_convite: inviteLinkHttps('K7M2Q9XA'),
  link_app: appLinkHttps(),
  link_video: 'https://youtu.be/exemplo',
  nome: 'Marcos Andrade',
  profissao: 'Engenheiro civil',
};

/** Administrador geral edita os textos que vão pelo WhatsApp. */
export default function MensagensProntas() {
  const c = useColors();
  const { isSuperAdmin } = useAuth();
  const [texts, setTexts] = useState<Record<TemplateKey, string>>(() => Object.fromEntries(KEYS.map((k) => [k, TEMPLATES[k].body])) as Record<TemplateKey, string>);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<TemplateKey>('convite');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase
      .from('message_templates')
      .select('key, body')
      .then(({ data }) => {
        const map = Object.fromEntries(((data as { key: string; body: string }[]) ?? []).map((t) => [t.key, t.body]));
        setSaved(map);
        setTexts((cur) => ({ ...cur, ...map }));
      });
  }, []);

  if (!isSuperAdmin) {
    return (
      <View style={{ flex: 1, padding: space(3), backgroundColor: c.bg }}>
        <Notice tone="info" icon="lock-closed-outline" text="Só o administrador geral muda as mensagens prontas." />
      </View>
    );
  }

  const t = TEMPLATES[open];
  const text = texts[open];
  const current = saved[open] ?? t.body;
  const changed = text.trim() !== current.trim();

  async function save() {
    if (text.trim().length < 10) return showAlert('Texto curto demais', 'Escreva a mensagem completa.');
    setSaving(true);
    const { error } = await supabase.from('message_templates').upsert({ key: open, body: text.trim() });
    setSaving(false);
    if (error) return showAlert('Não foi possível salvar', 'Tente de novo.');
    setSaved((s) => ({ ...s, [open]: text.trim() }));
    showAlert('Mensagem salva', 'A partir de agora, todos usam este texto.');
  }

  function insert(tag: string) {
    setTexts((cur) => ({ ...cur, [open]: `${cur[open]}{${tag}}` }));
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6), gap: space(2.5) }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
          {KEYS.map((k) => (
            <Pressable
              key={k}
              onPress={() => setOpen(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: open === k }}
              style={[styles.seg, { backgroundColor: open === k ? c.accent : c.surface }]}
            >
              <Text style={{ color: open === k ? c.onAccent : c.text, fontFamily: font.semibold, fontSize: 14 }}>{TEMPLATES[k].title}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{t.when}</Text>

        <Field label="Texto da mensagem" value={text} onChangeText={(v) => setTexts((cur) => ({ ...cur, [open]: v }))} multiline maxLength={1500} style={{ minHeight: 220 }} />

        <View style={{ gap: space(1) }}>
          <SectionTitle>Toque para inserir um dado</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
            {t.placeholders.map(([tag, desc]) => (
              <Pressable key={tag} onPress={() => insert(tag)} style={[styles.tag, { borderColor: c.border, backgroundColor: c.card }]} accessibilityRole="button">
                <Text style={[type.caption, { color: c.accent }]}>{`{${tag}}`}</Text>
                <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{desc}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
            Texto entre *asteriscos* fica em negrito no WhatsApp. Links que começam com https:// ficam azuis e clicáveis.
          </Text>
        </View>

        <View style={{ gap: space(1) }}>
          <SectionTitle>Prévia</SectionTitle>
          <View style={[styles.bubble, { backgroundColor: '#DCF8C6' }]}>
            <Text style={{ color: '#111', fontSize: 15, lineHeight: 21, fontFamily: font.regular }}>
              {fillTemplate(text, SAMPLE)}
            </Text>
          </View>
        </View>

        <Button title="Salvar mensagem" icon="checkmark" onPress={save} loading={saving} disabled={!changed} />
        {text.trim() !== t.body.trim() && (
          <Button title="Voltar ao texto padrão" variant="ghost" onPress={() => setTexts((cur) => ({ ...cur, [open]: t.body }))} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  seg: { paddingHorizontal: 14, minHeight: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tag: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6, gap: 2 },
  bubble: { borderRadius: radius.md, borderTopLeftRadius: 4, padding: space(1.5) },
});
