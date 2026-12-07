import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field } from '../components/ui';
import { PRIVACY_URL, TERMS_URL } from '../lib/constants';
import { isValidPhone, maskPhone, openUrl, toE164 } from '../lib/format';
import { SHOW_DEMO_HINTS, supabase } from '../lib/supabase';
import { font, space, type, useColors } from '../lib/theme';

export default function Login() {
  const c = useColors();
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function send() {
    if (!isValidPhone(phone)) {
      setError('Digite o celular com DDD, ex.: (62) 99999-9999');
      return;
    }
    setError('');
    setLoading(true);
    const e164 = toE164(phone);
    const { error: err } = await supabase.auth.signInWithOtp({ phone: e164 });
    setLoading(false);
    if (err) {
      setError('Não foi possível enviar o código. Confira o número e tente de novo.');
      return;
    }
    router.push({ pathname: '/verificar', params: { phone: e164 } });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <View style={{ gap: space(2), marginTop: space(2) }}>
          <View style={[styles.brandPlate, { backgroundColor: c.brandPlate }]}>
            <Image source={require('../../assets/brand-logo.jpg')} style={styles.brand} contentFit="contain" accessibilityLabel="Talentos do Pai" />
          </View>
          <Text style={[type.body, { color: c.textMuted, textAlign: 'center' }]}>
            Conectando talentos, gerando oportunidades e transformando vidas.
          </Text>
          <View style={[styles.verse, { borderLeftColor: c.gold }]}>
            <Text style={[type.body, { color: c.text, fontFamily: 'Fraunces_400Regular_Italic', fontSize: 18, lineHeight: 26 }]}>
              “Cada um exerça o dom que recebeu para servir aos outros.”
            </Text>
            <Text style={[type.caption, { color: c.textMuted }]}>1 Pedro 4:10</Text>
          </View>
        </View>

        <View style={{ gap: space(2) }}>
          <Field
            label="Seu celular"
            placeholder="(62) 99999-9999"
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            value={phone}
            onChangeText={(v) => setPhone(maskPhone(v))}
            error={error}
            help={SHOW_DEMO_HINTS ? 'Demonstração: digite qualquer celular. Nenhum SMS é enviado.' : 'Enviaremos um código por SMS. Não há senha.'}
            returnKeyType="done"
            onSubmitEditing={send}
          />
          <Button title="Receber código" onPress={send} loading={loading} />
          <Text style={[type.caption, { color: c.textMuted, textAlign: 'center', fontFamily: font.regular }]}>
            Recebeu um convite? Entre com o seu celular e, na tela seguinte, toque em <Text style={{ fontFamily: font.semibold, color: c.text }}>Recebi um convite</Text>.
          </Text>
          <Text style={[type.caption, { color: c.textMuted, textAlign: 'center', fontFamily: font.regular }]}>
            Ao continuar, você concorda com os{' '}
            <Text style={{ color: c.accent }} onPress={() => router.push('/termos')}>
              Termos de uso
            </Text>{' '}
            e a{' '}
            <Text style={{ color: c.accent }} onPress={() => router.push('/privacidade')}>
              Política de privacidade
            </Text>
            .
          </Text>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, padding: space(3), gap: space(4), justifyContent: 'space-between', paddingBottom: space(4) },
  brandPlate: { borderRadius: 20, overflow: 'hidden', alignItems: 'center' },
  brand: { width: '100%', maxWidth: 300, aspectRatio: 530 / 485 },
  verse: { borderLeftWidth: 3, paddingLeft: space(1.5), gap: 4, marginTop: space(1) },
});
