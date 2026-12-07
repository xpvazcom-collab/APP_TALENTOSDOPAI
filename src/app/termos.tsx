import { ScrollView } from 'react-native';
import { LegalDoc } from '../components/LegalDoc';
import { TERMS, TERMS_INTRO } from '../lib/legal';
import { space, useColors } from '../lib/theme';

/** Termos de Uso dentro do app (mesmo texto do site e de docs/termos-de-uso.md). */
export default function Terms() {
  const c = useColors();
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6) }}>
      <LegalDoc intro={TERMS_INTRO} sections={TERMS} />
    </ScrollView>
  );
}
