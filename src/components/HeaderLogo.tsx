import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, space, useColors } from '../lib/theme';

/** Logo do Talentos do Pai: tocar leva para a página inicial (Buscar). */
export function HeaderLogo({ width = 112 }: { width?: number }) {
  const c = useColors();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.navigate('/')}
      accessibilityRole="button"
      accessibilityLabel="Talentos do Pai: ir para a página inicial"
      hitSlop={8}
      style={[styles.plate, { backgroundColor: c.brandPlate }]}
    >
      <Image source={require('../../assets/brand-horizontal.jpg')} style={{ width, height: width * 0.327 }} contentFit="contain" />
    </Pressable>
  );
}

/** Topo das abas: seta para voltar (à página anterior ou à inicial) e o logo, que leva à página inicial. */
export function PageTop() {
  const c = useColors();
  const router = useRouter();
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        hitSlop={12}
        style={[styles.back, { backgroundColor: c.surface }]}
      >
        <Ionicons name="arrow-back" size={22} color={c.accent} />
      </Pressable>
      <HeaderLogo />
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { borderRadius: radius.sm, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space(0.5) },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
