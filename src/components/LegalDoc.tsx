import { Text, View } from 'react-native';
import type { LegalSection } from '../lib/legal';
import { DRAFT_NOTICE, TERMS_UPDATED, TERMS_VERSION } from '../lib/legal';
import { font, radius, space, type, useColors } from '../lib/theme';
import { Notice } from './ui';

/**
 * Texto integral de um documento jurídico. Cláusulas que limitam direitos aparecem em destaque
 * (fundo e borda), como pede o art. 54, § 4º, do Código de Defesa do Consumidor.
 */
export function LegalDoc({ intro, sections }: { intro: string[]; sections: LegalSection[] }) {
  const c = useColors();
  return (
    <View style={{ gap: space(2.5) }}>
      <Notice tone="warning" icon="document-text-outline" text={DRAFT_NOTICE} />
      <Text style={[type.caption, { color: c.textMuted }]}>
        Versão {TERMS_VERSION} · Última atualização: {TERMS_UPDATED}
      </Text>
      <View style={{ gap: space(0.75) }}>
        {intro.map((p, i) => (
          <Text key={i} selectable style={[type.body, { color: c.textMuted, fontSize: 15, lineHeight: 22, fontFamily: p === p.toUpperCase() ? font.semibold : font.regular }]}>
            {p}
          </Text>
        ))}
      </View>
      {sections.map((s) => (
        <View
          key={s.title}
          style={[{ gap: space(1) }, s.highlight && { backgroundColor: c.accentSoft, borderLeftWidth: 4, borderLeftColor: c.accent, borderRadius: radius.md, padding: space(1.75) }]}
        >
          <Text style={{ fontFamily: 'Fraunces_600SemiBold', fontSize: 18, color: c.text }}>{s.title}</Text>
          {s.highlight && (
            <Text style={[type.caption, { color: c.accent, fontFamily: font.semibold }]}>Cláusula em destaque: leia com atenção</Text>
          )}
          {s.body.map((p, i) => (
            <Text key={i} selectable style={[type.body, { color: c.text, fontSize: 15, lineHeight: 23, fontFamily: s.highlight ? font.medium : font.regular }]}>
              {p}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}
