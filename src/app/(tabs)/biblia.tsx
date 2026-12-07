import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PageTop } from '../../components/HeaderLogo';
import { SectionTitle } from '../../components/ui';
import { VerseCard } from '../../components/VerseCard';
import { useAuth } from '../../lib/auth';
import { BOOKS, PLANS, youVersionUrl, type Book } from '../../lib/bible';
import { openUrl } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { font, radius, space, type, useColors } from '../../lib/theme';

/** Aba Bíblia: versículo do dia, planos de estudo e leitura livre. */
export default function Biblia() {
  const c = useColors();
  const router = useRouter();
  const { member } = useAuth();
  const [done, setDone] = useState<Record<string, number>>({});
  const [testament, setTestament] = useState<'AT' | 'NT'>('NT');
  const [book, setBook] = useState<Book | null>(null);
  const [remind, setRemind] = useState(false);

  useFocusEffect(
    useCallback(() => {
      supabase
        .from('reading_progress')
        .select('plan_id, day')
        .eq('user_id', member?.user_id ?? '')
        .then(({ data }) => {
          const map: Record<string, number> = {};
          for (const r of (data as { plan_id: string }[]) ?? []) map[r.plan_id] = (map[r.plan_id] ?? 0) + 1;
          setDone(map);
        });
      // propósito mensal: lembra 30 dias depois da última oferta
      supabase
        .from('offerings')
        .select('created_at, monthly')
        .eq('user_id', member?.user_id ?? '')
        .order('created_at', { ascending: false })
        .limit(1)
        .then(({ data }) => {
          const last = (data as { created_at: string; monthly: boolean }[] | null)?.[0];
          setRemind(!!last?.monthly && Date.now() - new Date(last.created_at).getTime() > 30 * 864e5);
        });
    }, [member?.user_id])
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(2.5), gap: space(3), paddingBottom: space(6) }}>
        <PageTop />
        <Text style={[type.title, { color: c.text }]}>Bíblia</Text>
        <VerseCard />

        {/* Semeie */}
        <Pressable
          onPress={() => router.push('/semeie')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.purpose, { borderColor: c.gold, backgroundColor: c.card, opacity: pressed ? 0.85 : 1 }]}
        >
          <Ionicons name="leaf" size={26} color={c.goldText} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{remind ? 'Lembrete do seu propósito mensal' : 'Transborde e semeie!'}</Text>
            <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Sua contribuição mantém o Talentos do Pai no ar e alcança mais pessoas.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
        </Pressable>

        <View style={{ gap: space(1.5) }}>
          <SectionTitle>Planos de estudo</SectionTitle>
          {PLANS.map((p) => {
            const n = done[p.id] ?? 0;
            const pct = Math.min(1, n / p.days.length);
            return (
              <Pressable
                key={p.id}
                onPress={() => router.push({ pathname: '/plano/[id]', params: { id: p.id } })}
                accessibilityRole="button"
                style={({ pressed }) => [styles.plan, { backgroundColor: c.card, borderColor: c.border, opacity: pressed ? 0.85 : 1 }]}
              >
                <View style={[styles.planIcon, { backgroundColor: c.accentSoft }]}>
                  <Ionicons name={p.icon} size={22} color={c.accent} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{p.title}</Text>
                  <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]} numberOfLines={2}>
                    {p.description}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.bar, { backgroundColor: c.border }]}>
                      <View style={{ width: `${pct * 100}%`, height: 6, backgroundColor: n >= p.days.length ? c.success : c.gold }} />
                    </View>
                    <Text style={[type.caption, { color: c.textMuted }]}>
                      {n}/{p.days.length}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: space(1.5) }}>
          <SectionTitle>Ler a Bíblia</SectionTitle>
          <View style={[styles.seg, { backgroundColor: c.surface }]}>
            {(['AT', 'NT'] as const).map((t) => (
              <Pressable
                key={t}
                onPress={() => {
                  setTestament(t);
                  setBook(null);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: testament === t }}
                style={[styles.segBtn, testament === t && { backgroundColor: c.card }]}
              >
                <Text style={[type.caption, { color: testament === t ? c.text : c.textMuted }]}>{t === 'AT' ? 'Antigo Testamento' : 'Novo Testamento'}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.wrap}>
            {BOOKS.filter((b) => b.testament === testament).map((b) => (
              <Pressable
                key={b.id}
                onPress={() => setBook(book?.id === b.id ? null : b)}
                style={[styles.book, { backgroundColor: book?.id === b.id ? c.accent : c.card, borderColor: c.border }]}
                accessibilityRole="button"
              >
                <Text style={[type.caption, { color: book?.id === b.id ? c.onAccent : c.text }]}>{b.name}</Text>
              </Pressable>
            ))}
          </View>
          {book && (
            <View style={[styles.chapters, { backgroundColor: c.surface }]}>
              <Text style={[type.caption, { color: c.text }]}>{book.name}: escolha o capítulo</Text>
              <View style={styles.wrap}>
                {Array.from({ length: book.chapters }, (_, i) => i + 1).map((n) => (
                  <Pressable
                    key={n}
                    onPress={() => router.push({ pathname: '/leitura/[livro]/[capitulo]', params: { livro: book.id, capitulo: String(n) } })}
                    style={[styles.chapter, { backgroundColor: c.card, borderColor: c.border }]}
                    accessibilityRole="button"
                    accessibilityLabel={`${book.name} capítulo ${n}`}
                  >
                    <Text style={[type.caption, { color: c.text }]}>{n}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          <Pressable onPress={() => openUrl(youVersionUrl('JHN', 1))} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityRole="link">
            <Ionicons name="open-outline" size={16} color={c.accent} />
            <Text style={[type.caption, { color: c.accent }]}>Mais versões e planos no app Bíblia (YouVersion)</Text>
          </Pressable>
          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
            Texto bíblico: tradução João Ferreira de Almeida (domínio público).
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  purpose: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(2), borderRadius: radius.lg, borderWidth: 1.5 },
  plan: { flexDirection: 'row', gap: space(1.5), padding: space(1.75), borderRadius: radius.md, borderWidth: 1 },
  planIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bar: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  seg: { flexDirection: 'row', padding: 4, borderRadius: radius.md, gap: 4 },
  segBtn: { flex: 1, minHeight: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  book: { paddingHorizontal: 12, minHeight: 36, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center' },
  chapters: { borderRadius: radius.md, padding: space(1.5), gap: space(1) },
  chapter: { width: 44, height: 40, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
});
