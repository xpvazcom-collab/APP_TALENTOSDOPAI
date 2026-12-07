import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../components/ui';
import { bookOf, BOOKS, fetchChapter, youVersionUrl, type Verse } from '../../../lib/bible';
import { openUrl } from '../../../lib/format';
import { font, radius, space, type, useColors } from '../../../lib/theme';

/** Leitura de um capítulo (Almeida), com anterior/próximo e tamanho da letra. */
export default function Leitura() {
  const c = useColors();
  const router = useRouter();
  const { livro, capitulo, destaque } = useLocalSearchParams<{ livro: string; capitulo: string; destaque?: string }>();
  const book = bookOf(String(livro));
  const ch = Number(capitulo) || 1;
  const mark = Number(destaque) || 0;
  const [verses, setVerses] = useState<Verse[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState(18);

  useEffect(() => {
    let alive = true;
    setVerses(null);
    setFailed(false);
    fetchChapter(String(livro), ch)
      .then((v) => alive && setVerses(v))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [livro, ch]);

  if (!book) return null;
  const idx = BOOKS.findIndex((b) => b.id === book.id);
  const prev = ch > 1 ? { livro: book.id, capitulo: ch - 1 } : idx > 0 ? { livro: BOOKS[idx - 1].id, capitulo: BOOKS[idx - 1].chapters } : null;
  const next = ch < book.chapters ? { livro: book.id, capitulo: ch + 1 } : idx < BOOKS.length - 1 ? { livro: BOOKS[idx + 1].id, capitulo: 1 } : null;
  const go = (p: { livro: string; capitulo: number }) => router.replace({ pathname: '/leitura/[livro]/[capitulo]', params: { livro: p.livro, capitulo: String(p.capitulo) } });

  return (
    <>
      <Stack.Screen
        options={{
          title: `${book.name} ${ch}`,
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              <Pressable onPress={() => setSize((s) => Math.max(14, s - 2))} hitSlop={10} accessibilityLabel="Diminuir letra">
                <Text style={{ color: c.accent, fontFamily: font.semibold, fontSize: 15 }}>A−</Text>
              </Pressable>
              <Pressable onPress={() => setSize((s) => Math.min(28, s + 2))} hitSlop={10} accessibilityLabel="Aumentar letra">
                <Text style={{ color: c.accent, fontFamily: font.semibold, fontSize: 18 }}>A+</Text>
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6), gap: space(2) }}>
        <Text style={[type.title, { color: c.text }]}>
          {book.name} {ch}
        </Text>
        {!verses && !failed && <ActivityIndicator color={c.accent} style={{ marginTop: space(4) }} />}
        {failed && (
          <View style={{ gap: space(1.5) }}>
            <Text style={[type.body, { color: c.textMuted }]}>Não foi possível carregar agora. Confira a internet ou abra no app Bíblia.</Text>
            <Button title="Abrir no app Bíblia (YouVersion)" icon="open-outline" variant="secondary" onPress={() => openUrl(youVersionUrl(book.id, ch))} />
          </View>
        )}
        {verses && (
          <Text style={{ color: c.text, fontSize: size, lineHeight: size * 1.6, fontFamily: 'Montserrat_400Regular' }} selectable>
            {verses.map((v) => (
              <Text key={v.verse} style={v.verse === mark ? { backgroundColor: c.accentSoft } : undefined}>
                <Text style={{ color: c.goldText, fontSize: size * 0.65, fontFamily: font.bold }}>{v.verse} </Text>
                {v.text}{' '}
              </Text>
            ))}
          </Text>
        )}
        <View style={styles.nav}>
          {prev ? (
            <Pressable onPress={() => go(prev)} style={[styles.navBtn, { backgroundColor: c.surface }]} accessibilityRole="button">
              <Ionicons name="chevron-back" size={18} color={c.accent} />
              <Text style={[type.caption, { color: c.text }]}>Anterior</Text>
            </Pressable>
          ) : (
            <View />
          )}
          {next && (
            <Pressable onPress={() => go(next)} style={[styles.navBtn, { backgroundColor: c.surface }]} accessibilityRole="button">
              <Text style={[type.caption, { color: c.text }]}>Próximo</Text>
              <Ionicons name="chevron-forward" size={18} color={c.accent} />
            </Pressable>
          )}
        </View>
        <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Tradução João Ferreira de Almeida (domínio público).</Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space(1) },
  navBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space(2), minHeight: 44, borderRadius: radius.pill },
});
