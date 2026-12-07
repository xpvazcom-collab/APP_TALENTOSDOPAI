import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dailyVerse, fetchRef, refLabel, type Verse } from '../lib/bible';
import { shareOnWhatsApp } from '../lib/invite';
import { font, radius, space, type, useColors } from '../lib/theme';

/** Versículo do dia para empreendedores: texto (Almeida), referência e uma reflexão curta. */
export function VerseCard({ compact }: { compact?: boolean }) {
  const c = useColors();
  const router = useRouter();
  const v = dailyVerse();
  const [verses, setVerses] = useState<Verse[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchRef(v)
      .then((list) => alive && setVerses(list))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [v]);

  const text = verses?.map((x) => x.text).join(' ') ?? '';
  const label = refLabel(v);

  function share() {
    shareOnWhatsApp(`📖 *Versículo do dia*\n\n“${text}”\n${label}\n\n${v.reflection}\n\n_Talentos do Pai_`);
  }

  return (
    <View style={[styles.card, { backgroundColor: c.accent }]}>
      <View style={styles.head}>
        <Ionicons name="sunny-outline" size={16} color={c.gold} />
        <Text style={[type.caption, { color: c.gold, letterSpacing: 0.4 }]}>VERSÍCULO DO DIA</Text>
      </View>
      {text ? (
        <Text style={[styles.verse, { color: '#FFFDF8', fontSize: compact ? 17 : 20, lineHeight: compact ? 25 : 29 }]} numberOfLines={compact ? 4 : undefined}>
          “{text}”
        </Text>
      ) : (
        <Text style={[styles.verse, { color: '#FFFDF8', opacity: 0.85, fontSize: 17 }]}>{failed ? 'Abra para ler o versículo de hoje.' : 'Carregando…'}</Text>
      )}
      <Text style={[type.caption, { color: c.gold }]}>{label}</Text>
      {!compact && <Text style={[type.body, { color: '#F8F4E9', fontSize: 15, lineHeight: 22, opacity: 0.92 }]}>{v.reflection}</Text>}
      <View style={styles.actions}>
        <Pressable onPress={() => router.push({ pathname: '/leitura/[livro]/[capitulo]', params: { livro: v.book, capitulo: String(v.chapter), destaque: String(v.from ?? '') } })} hitSlop={8} accessibilityRole="button" style={styles.action}>
          <Ionicons name="book-outline" size={16} color="#FFFDF8" />
          <Text style={[type.caption, { color: '#FFFDF8' }]}>Ler o capítulo</Text>
        </Pressable>
        {!!text && (
          <Pressable onPress={share} hitSlop={8} accessibilityRole="button" style={styles.action}>
            <Ionicons name="logo-whatsapp" size={16} color="#FFFDF8" />
            <Text style={[type.caption, { color: '#FFFDF8' }]}>Compartilhar</Text>
          </Pressable>
        )}
        {compact && (
          <Pressable onPress={() => router.push('/biblia')} hitSlop={8} accessibilityRole="button" style={styles.action}>
            <Text style={[type.caption, { color: c.gold, fontFamily: font.semibold }]}>Reflexão ›</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space(2), gap: space(1) },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  verse: { fontFamily: 'Fraunces_400Regular_Italic' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
});
