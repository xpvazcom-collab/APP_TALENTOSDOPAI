import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { categoryLabel } from '../lib/constants';
import { placeText } from '../lib/taxonomy';
import { RatingBadge } from './Stars';
import type { Professional } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';
import { Skeleton } from './ui';

export function Avatar({ uri, name, size = 64 }: { uri?: string; name: string; size?: number }) {
  const c = useColors();
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.skeleton }}
        contentFit="cover"
        transition={200}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c.accent, fontFamily: font.bold, fontSize: size / 2.8 }}>{initials}</Text>
    </View>
  );
}

export function ProfessionalCard({
  pro,
  photoUrl,
  onPress,
  preview,
}: {
  pro: Pick<Professional, 'display_name' | 'profession' | 'category' | 'city' | 'activities'> & Partial<Pick<Professional, 'neighborhood' | 'state' | 'person_type' | 'rating_avg' | 'rating_count' | 'discount_pct'>>;
  photoUrl?: string;
  onPress?: () => void;
  preview?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${pro.display_name}, ${pro.profession}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: c.card, borderColor: c.border, transform: [{ scale: pressed ? 0.98 : 1 }] },
      ]}
    >
      <Avatar uri={photoUrl} name={pro.display_name || '?'} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]} numberOfLines={1}>
          {pro.display_name || 'Seu nome'}
          {pro.person_type === 'empresa' && <Text style={{ color: c.goldText, fontSize: 12 }}>  · Empresa</Text>}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[type.body, { color: c.textMuted, fontSize: 15, flexShrink: 1 }]} numberOfLines={1}>
            {pro.profession || 'Sua profissão'}
          </Text>
          <RatingBadge avg={pro.rating_avg} count={pro.rating_count} />
        </View>
        <Text style={[type.caption, { color: c.accent }]} numberOfLines={1}>
          {categoryLabel(pro.category)}
          {placeText(pro) ? ` · ${placeText(pro)}` : ''}
        </Text>
        {(pro.discount_pct ?? 0) > 0 && (
          <View style={[styles.discount, { backgroundColor: c.gold }]}>
            <Ionicons name="pricetag" size={11} color="#1F3A2A" />
            <Text style={{ color: '#1F3A2A', fontFamily: font.bold, fontSize: 11 }}>{pro.discount_pct}% OFF Talentos do Pai</Text>
          </View>
        )}
      </View>
      {!preview && <Ionicons name="chevron-forward" size={20} color={c.textMuted} />}
    </Pressable>
  );
}

export function ProfessionalCardSkeleton() {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      <Skeleton style={{ width: 64, height: 64, borderRadius: 32 }} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton style={{ height: 16, width: '60%' }} />
        <Skeleton style={{ height: 14, width: '40%' }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  discount: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, marginTop: 2 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    padding: space(2),
    borderRadius: radius.lg,
    borderWidth: 1,
    shadowColor: '#203A2C',
    shadowOpacity: 0.045,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
});
