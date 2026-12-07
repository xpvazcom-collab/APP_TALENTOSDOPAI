import { Image } from 'expo-image';

/** Marca do Talentos do Pai (usada nas telas de entrada, espera e convite). */
export function BrandMark({ size = 72 }: { size?: number }) {
  return (
    <Image
      source={require('../../assets/brand-logo.jpg')}
      style={{ width: size, height: size, alignSelf: 'center', borderRadius: size / 5 }}
      contentFit="contain"
      accessibilityLabel="Talentos do Pai"
    />
  );
}
