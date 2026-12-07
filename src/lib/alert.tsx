import { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { font, radius, space, type, useColors } from './theme';

export type AlertButton = { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };
type Payload = { title: string; message?: string; buttons: AlertButton[] };

let show: ((p: Payload) => void) | null = null;

/**
 * Mesmo uso do Alert.alert do React Native.
 * No iPhone/Android usa o alerta nativo; no navegador mostra uma janela própria
 * (o Alert nativo não existe na web).
 */
export function showAlert(title: string, message?: string, buttons: AlertButton[] = [{ text: 'OK' }]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  show?.({ title, message, buttons });
}

/** Coloque uma vez na raiz do app. */
export function AlertHost() {
  const c = useColors();
  const [current, setCurrent] = useState<Payload | null>(null);

  useEffect(() => {
    show = setCurrent;
    return () => {
      show = null;
    };
  }, []);

  if (!current) return null;
  const many = current.buttons.length > 2;
  const close = (b?: AlertButton) => {
    setCurrent(null);
    b?.onPress?.();
  };
  const cancel = current.buttons.find((b) => b.style === 'cancel');

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => close(cancel)}>
      <Pressable style={styles.backdrop} onPress={() => close(cancel)}>
        <Pressable style={[styles.box, { backgroundColor: c.card }]} onPress={() => {}}>
          <Text style={[type.body, { color: c.text, fontFamily: font.bold, fontSize: 17, textAlign: 'center' }]}>{current.title}</Text>
          {!!current.message && (
            <Text style={[type.body, { color: c.textMuted, fontSize: 15, textAlign: 'center' }]}>{current.message}</Text>
          )}
          <View style={{ flexDirection: many ? 'column' : 'row', gap: space(1), marginTop: space(1) }}>
            {current.buttons.map((b) => (
              <Pressable
                key={b.text}
                onPress={() => close(b)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.btn,
                  !many && { flex: 1 },
                  {
                    backgroundColor: b.style === 'cancel' ? c.surface : b.style === 'destructive' ? c.danger : c.accent,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text style={[type.body, { color: b.style === 'cancel' ? c.text : c.onAccent, fontFamily: font.semibold, fontSize: 15 }]}>
                  {b.text}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: space(3) },
  box: { width: '100%', maxWidth: 340, borderRadius: radius.lg, padding: space(2.5), gap: space(1) },
  btn: { minHeight: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(2) },
});
