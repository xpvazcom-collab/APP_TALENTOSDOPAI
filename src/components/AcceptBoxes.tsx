import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { ACCEPT_AGE, ACCEPT_MARKETING, ACCEPT_PRIVACY, ACCEPT_TERMS, PRIVACY_HASH, PRIVACY_VERSION, TERMS_HASH, TERMS_VERSION } from '../lib/legal';
import { supabase } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';

export type Acceptance = { terms: boolean; privacy: boolean; age: boolean; marketing: boolean };
export const EMPTY_ACCEPTANCE: Acceptance = { terms: false, privacy: false, age: false, marketing: false };
export const acceptanceComplete = (a: Acceptance) => a.terms && a.privacy && a.age;

/** Grava o aceite (versão + SHA-256 do texto aceito) no histórico. Nada é sobrescrito. */
export async function saveAcceptance(a: Acceptance) {
  return supabase.rpc('accept_legal', {
    p_terms_version: TERMS_VERSION,
    p_privacy_version: PRIVACY_VERSION,
    p_terms_hash: TERMS_HASH,
    p_privacy_hash: PRIVACY_HASH,
    p_age_declared: a.age,
    p_marketing: a.marketing,
  });
}

function Box({ on, text, link, onToggle }: { on: boolean; text: string; link?: { label: string; to: '/termos' | '/privacidade' }; onToggle: () => void }) {
  const c = useColors();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={onToggle}
      style={{ flexDirection: 'row', gap: space(1.25), padding: space(1.5), borderRadius: radius.md, backgroundColor: c.surface, alignItems: 'flex-start' }}
    >
      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? c.accent : c.textMuted} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[type.caption, { color: c.text, fontFamily: font.regular, lineHeight: 19 }]}>{text}</Text>
        {link && (
          <Text onPress={() => router.push(link.to)} style={[type.caption, { color: c.accent, fontFamily: font.semibold }]}>
            {link.label}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/**
 * Documento 03: aceite com caixas separadas. Termos, ciência da Política e idade são obrigatórios;
 * novidades é opcional e começa desmarcado.
 */
export function AcceptBoxes({ value, onChange }: { value: Acceptance; onChange: (v: Acceptance) => void }) {
  const c = useColors();
  const toggle = (k: keyof Acceptance) => () => onChange({ ...value, [k]: !value[k] });
  return (
    <View style={{ gap: space(1) }}>
      <Box on={value.terms} onToggle={toggle('terms')} text={ACCEPT_TERMS} link={{ label: 'Ler os Termos de Uso (cláusulas em destaque)', to: '/termos' }} />
      <Box on={value.privacy} onToggle={toggle('privacy')} text={ACCEPT_PRIVACY} link={{ label: 'Ler a Política de Privacidade', to: '/privacidade' }} />
      <Box on={value.age} onToggle={toggle('age')} text={ACCEPT_AGE} />
      <Text style={[type.caption, { color: c.textMuted, marginTop: space(0.5) }]}>Autorização opcional</Text>
      <Box on={value.marketing} onToggle={toggle('marketing')} text={ACCEPT_MARKETING} />
    </View>
  );
}
