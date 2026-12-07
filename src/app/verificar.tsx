import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../components/ui';
import { maskPhone } from '../lib/format';
import { SHOW_DEMO_HINTS, supabase } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';

const LENGTH = 6;

export default function Verify() {
  const c = useColors();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(60);
  const input = useRef<TextInput>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function verify(value = code) {
    if (value.length !== LENGTH) return;
    setLoading(true);
    setError('');
    const { error: err } = await supabase.auth.verifyOtp({ phone, token: value, type: 'sms' });
    setLoading(false);
    if (err) setError('Código inválido ou expirado. Confira e tente de novo.');
    // se der certo, o app segue sozinho para a próxima tela
  }

  async function resend() {
    setWait(60);
    setError('');
    await supabase.auth.signInWithOtp({ phone });
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.wrap, { backgroundColor: c.bg }]}>
      <View style={{ gap: space(1) }}>
        <Text style={[type.title, { color: c.text }]}>Digite o código</Text>
        <Text style={[type.body, { color: c.textMuted }]}>
          Enviamos 6 números por SMS para {maskPhone(phone ?? '')}.
        </Text>
      </View>

      <Pressable onPress={() => input.current?.focus()} style={styles.boxes} accessibilityLabel="Campo do código">
        {Array.from({ length: LENGTH }).map((_, i) => {
          const active = i === code.length;
          return (
            <View
              key={i}
              style={[
                styles.box,
                { backgroundColor: c.surface, borderColor: error ? c.danger : active ? c.accent : 'transparent' },
              ]}
            >
              <Text style={[type.title, { color: c.text }]}>{code[i] ?? ''}</Text>
            </View>
          );
        })}
      </Pressable>
      <TextInput
        ref={input}
        value={code}
        onChangeText={(v) => {
          const d = v.replace(/\D/g, '').slice(0, LENGTH);
          setCode(d);
          if (d.length === LENGTH) verify(d);
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus
        maxLength={LENGTH}
        style={styles.hidden}
      />
      {SHOW_DEMO_HINTS && (
        <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Demonstração: digite qualquer código de 6 números, ex.: 123456.</Text>
      )}
      {!!error && <Text style={[type.caption, { color: c.danger }]}>{error}</Text>}

      <Button title="Confirmar" onPress={() => verify()} loading={loading} disabled={code.length !== LENGTH} />
      <Button
        variant="ghost"
        title={wait > 0 ? `Reenviar código em ${wait}s` : 'Reenviar código'}
        onPress={resend}
        disabled={wait > 0}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: space(3), gap: space(3) },
  boxes: { flexDirection: 'row', justifyContent: 'space-between' },
  box: { width: 48, height: 58, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  hidden: { position: 'absolute', opacity: 0, height: 1, width: 1 },
});
