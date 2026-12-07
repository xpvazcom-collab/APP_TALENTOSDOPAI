import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { fetchRef, planOf, refLabel, youVersionUrl, type Verse } from '../../lib/bible';
import { openUrl } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { font, radius, space, type, useColors } from '../../lib/theme';

/** Um plano de estudo: dias com a leitura e "Marcar como lido". */
export default function Plano() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const plan = planOf(String(id));
  const { member } = useAuth();
  const [done, setDone] = useState<Set<number>>(new Set());
  const [open, setOpen] = useState<number | null>(null);
  const [text, setText] = useState<Record<number, Verse[][] | 'erro'>>({});

  const load = useCallback(async () => {
    const { data } = await supabase.from('reading_progress').select('day').eq('user_id', member?.user_id ?? '').eq('plan_id', String(id));
    const set = new Set(((data as { day: number }[]) ?? []).map((r) => r.day));
    setDone(set);
    // abre o primeiro dia ainda não lido
    if (plan) setOpen((cur) => cur ?? (plan.days.findIndex((_, i) => !set.has(i + 1)) + 1 || 1));
  }, [id, member?.user_id, plan]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!plan || !open || text[open]) return;
    Promise.all(plan.days[open - 1].refs.map(fetchRef))
      .then((list) => setText((t) => ({ ...t, [open]: list })))
      .catch(() => setText((t) => ({ ...t, [open]: 'erro' })));
  }, [open, plan, text]);

  if (!plan) return null;

  async function toggle(day: number) {
    if (!member) return;
    if (done.has(day)) {
      await supabase.from('reading_progress').delete().eq('user_id', member.user_id).eq('plan_id', plan!.id).eq('day', day);
    } else {
      await supabase.from('reading_progress').insert({ user_id: member.user_id, plan_id: plan!.id, day });
      const nextDay = plan!.days.findIndex((_, i) => i + 1 > day && !done.has(i + 1)) + 1;
      if (nextDay) setOpen(nextDay);
    }
    load();
  }

  return (
    <>
      <Stack.Screen options={{ title: plan.title }} />
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6), gap: space(1.5) }}>
        <Text style={[type.body, { color: c.textMuted, fontSize: 15 }]}>{plan.description}</Text>
        <Text style={[type.caption, { color: c.goldText }]}>
          {done.size} de {plan.days.length} dias lidos
        </Text>
        {plan.days.map((d, i) => {
          const day = i + 1;
          const isOpen = open === day;
          const isDone = done.has(day);
          const content = text[day];
          return (
            <View key={day} style={[styles.day, { backgroundColor: c.card, borderColor: isOpen ? c.accent : c.border }]}>
              <Pressable onPress={() => setOpen(isOpen ? null : day)} style={styles.dayHead} accessibilityRole="button">
                <Ionicons name={isDone ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={isDone ? c.success : c.textMuted} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Dia {day}</Text>
                  <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{d.title}</Text>
                  <Text style={[type.caption, { color: c.goldText }]}>{d.refs.map(refLabel).join(' · ')}</Text>
                </View>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={c.textMuted} />
              </Pressable>
              {isOpen && (
                <View style={{ gap: space(1.5) }}>
                  {!content && <ActivityIndicator color={c.accent} />}
                  {content === 'erro' && (
                    <Button title="Ler no app Bíblia (YouVersion)" icon="open-outline" variant="secondary" onPress={() => openUrl(youVersionUrl(d.refs[0].book, d.refs[0].chapter))} />
                  )}
                  {Array.isArray(content) &&
                    content.map((vs, k) => (
                      <Text key={k} style={{ color: c.text, fontSize: 17, lineHeight: 27, fontFamily: 'Montserrat_400Regular' }} selectable>
                        {vs.map((v) => (
                          <Text key={v.verse}>
                            <Text style={{ color: c.goldText, fontSize: 11, fontFamily: font.bold }}>{v.verse} </Text>
                            {v.text}{' '}
                          </Text>
                        ))}
                      </Text>
                    ))}
                  <Button title={isDone ? 'Desmarcar' : 'Marcar como lido'} icon={isDone ? 'close' : 'checkmark'} variant={isDone ? 'secondary' : 'primary'} onPress={() => toggle(day)} />
                </View>
              )}
            </View>
          );
        })}
        <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Tradução João Ferreira de Almeida (domínio público).</Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  day: { borderWidth: 1, borderRadius: radius.md, padding: space(1.75), gap: space(1.5) },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
});
