import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import { font, type, useColors } from '../lib/theme';

/** 4.5 → "4,5" */
export const ratingText = (v?: number | null) => (v ?? 0).toFixed(1).replace('.', ',');

/** Estrelas só para mostrar (aceita meia estrela). */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 1 }} accessibilityLabel={`${ratingText(value)} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons key={i} name={value >= i - 0.25 ? 'star' : value >= i - 0.75 ? 'star-half' : 'star-outline'} size={size} color={c.gold} />
      ))}
    </View>
  );
}

/** "★ 4,7 (12)" — resumo compacto para cartões. Sem avaliações: "Novo". */
export function RatingBadge({ avg, count, size = 13 }: { avg?: number | null; count?: number | null; size?: number }) {
  const c = useColors();
  if (!count) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }} accessibilityLabel={`Reputação ${ratingText(avg)} de 5, ${count} avaliações`}>
      <Ionicons name="star" size={size} color={c.gold} />
      <Text style={[type.caption, { color: c.text, fontFamily: font.semibold, fontSize: size }]}>{ratingText(avg)}</Text>
      <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, fontSize: size }]}>({count})</Text>
    </View>
  );
}

/** Escolher de 1 a 5 estrelas. */
export function StarsInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const c = useColors();
  const words = ['', 'Ruim', 'Regular', 'Bom', 'Muito bom', 'Excelente'];
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.caption, { color: c.text }]}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Pressable key={i} onPress={() => onChange(i)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${i} estrela${i > 1 ? 's' : ''}`}>
            <Ionicons name={value >= i ? 'star' : 'star-outline'} size={34} color={value >= i ? c.gold : c.textMuted} />
          </Pressable>
        ))}
        <Text style={[type.caption, { color: c.goldText, marginLeft: 6 }]}>{words[value]}</Text>
      </View>
    </View>
  );
}
