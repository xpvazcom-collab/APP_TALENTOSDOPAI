import { ScrollView } from 'react-native';
import { LegalDoc } from '../components/LegalDoc';
import { PRIVACY, PRIVACY_INTRO } from '../lib/legal';
import { space, useColors } from '../lib/theme';

/** Política de Privacidade dentro do app (mesmo texto do site e de docs/politica-de-privacidade.md). */
export default function Privacy() {
  const c = useColors();
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6) }}>
      <LegalDoc intro={PRIVACY_INTRO} sections={PRIVACY} />
    </ScrollView>
  );
}
