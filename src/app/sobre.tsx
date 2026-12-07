import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrandMark } from '../components/BrandMark';
import { Chip } from '../components/ui';
import { SUPPORT_EMAIL } from '../lib/constants';
import { openUrl } from '../lib/format';
import { socialLinks, usePlatformSettings } from '../lib/settings';
import { font, radius, space, type, useColors } from '../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const VALUES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'shield-checkmark-outline', title: 'Confiança', text: 'Cada entrada e cada perfil passam pela aprovação de uma pessoa da equipe.' },
  { icon: 'star-outline', title: 'Excelência', text: 'Valorizamos o trabalho bem feito e as avaliações verdadeiras.' },
  { icon: 'leaf-outline', title: 'Generosidade', text: 'Quem é abençoado abençoa: indica, ajuda e semeia.' },
  { icon: 'people-outline', title: 'Comunidade', text: 'Fortalecemos os pequenos negócios e o trabalho de quem está perto.' },
];

/** Sobre o Talentos do Pai: missão, história, valores, equipe e contato. */
export default function Sobre() {
  const c = useColors();
  const social = socialLinks(usePlatformSettings());
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(2.5), gap: space(3), paddingBottom: space(6) }}>
      <BrandMark size={88} />
      <Section title="Nossa missão">
        Conectar pessoas a profissionais de confiança, com valores cristãos, para que cada um coloque os seus talentos a serviço dos outros.
      </Section>
      <Section title="Nossa história">
        O Talentos do Pai nasceu em Goiânia, em 2026, de uma pergunta simples: por que é tão difícil encontrar um profissional de confiança, se ele
        pode estar bem perto de nós? Começamos com uma comunidade e hoje o app está aberto a todos que querem servir e prosperar.
      </Section>
      <View style={{ gap: space(1.5) }}>
        <Text style={[styles.h, { color: c.text }]}>Nossos valores</Text>
        {VALUES.map((v) => (
          <View key={v.title} style={[styles.value, { backgroundColor: c.surface }]}>
            <Ionicons name={v.icon} size={22} color={c.goldText} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{v.title}</Text>
              <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{v.text}</Text>
            </View>
          </View>
        ))}
      </View>
      <Section title="Nossa equipe">
        O Talentos do Pai é mantido pela XPVAZ TECH HUB, de Goiânia-GO, com a ajuda de administradores voluntários que aprovam entradas, revisam
        perfis e cuidam da comunidade.
      </Section>
      <View style={{ gap: space(1) }}>
        <Text style={[styles.h, { color: c.text }]}>Fale com a gente</Text>
        <Text style={[type.body, { color: c.text, fontSize: 15, lineHeight: 23 }]}>
          Dúvidas, sugestões ou ajuda: use Conta › Fale conosco ou escreva para{' '}
          <Text style={{ color: c.accent }} onPress={() => openUrl(`mailto:${SUPPORT_EMAIL}`)}>
            {SUPPORT_EMAIL}
          </Text>
          . Sua opinião ajuda o app a crescer.
        </Text>
        {social.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1), marginTop: space(1) }}>
            {social.map((l) => (
              <Chip key={l.key} label={l.label} icon={l.icon} onPress={() => openUrl(l.url)} />
            ))}
          </View>
        )}
      </View>
      <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, textAlign: 'center' }]}>
        XPVAZ TECH HUB · CNPJ 53.675.210/0001-46 · Goiânia-GO
      </Text>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: string | string[] }) {
  const c = useColors();
  return (
    <View style={{ gap: space(1) }}>
      <Text style={[styles.h, { color: c.text }]}>{title}</Text>
      <Text style={[type.body, { color: c.text, fontSize: 15, lineHeight: 23 }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  h: { fontFamily: 'Fraunces_600SemiBold', fontSize: 19 },
  value: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.75), borderRadius: radius.md },
});
