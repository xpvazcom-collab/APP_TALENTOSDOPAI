// "Conte o que você precisa": a pessoa escreve (ou fala) do jeito dela e o app indica a profissão.
// No navegador, o botão de microfone usa o reconhecimento de voz do próprio navegador.
// No celular, o microfone do teclado já faz o ditado.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { interpretar, type Interpretacao } from '../lib/buscaFalada';
import { categoryLabel } from '../lib/constants';
import { font, radius, space, type, useColors } from '../lib/theme';
import { Button } from './ui';

const EXEMPLOS = ['O chuveiro queimou', 'Vazamento na pia da cozinha', 'Preciso declarar o imposto de renda', 'Limpeza da casa no sábado'];

function reconhecedor(): any {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const R = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  return R ? new R() : null;
}

export function ConteOQuePrecisa({
  visible,
  onClose,
  cidades,
  quantos,
  onEscolher,
}: {
  visible: boolean;
  onClose: () => void;
  cidades: string[];
  /** quantos profissionais cadastrados há para a profissão (e cidade, se houver) */
  quantos: (category: string, profession: string, cidade: string | null) => number;
  onEscolher: (category: string, profession: string, cidade: string | null) => void;
}) {
  const c = useColors();
  const [frase, setFrase] = useState('');
  const [resultado, setResultado] = useState<Interpretacao | null>(null);
  const [ouvindo, setOuvindo] = useState(false);
  const rec = useRef<any>(null);
  const temVoz = Platform.OS === 'web' && !!reconhecedor();

  // ao fechar a janela, para de ouvir (onend devolve o estado do botão)
  useEffect(() => {
    if (!visible) rec.current?.stop?.();
  }, [visible]);

  function procurar(texto = frase) {
    if (texto.trim().length < 3) return;
    setResultado(interpretar(texto, cidades));
  }

  function falar() {
    if (ouvindo) {
      rec.current?.stop?.();
      return;
    }
    const r = reconhecedor();
    if (!r) return;
    rec.current = r;
    r.lang = 'pt-BR';
    r.interimResults = true;
    r.onresult = (e: any) => {
      const t = Array.from(e.results).map((x: any) => x[0].transcript).join(' ');
      setFrase(t);
      if (e.results[e.results.length - 1].isFinal) procurar(t);
    };
    r.onend = () => setOuvindo(false);
    r.onerror = () => setOuvindo(false);
    setOuvindo(true);
    setResultado(null);
    r.start();
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(2.5), gap: space(2), paddingBottom: space(6) }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[type.title, { color: c.text, fontFamily: font.display, flex: 1 }]}>Conte o que você precisa</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={10}>
            <Ionicons name="close" size={26} color={c.text} />
          </Pressable>
        </View>
        <Text style={[type.body, { color: c.textMuted, fontFamily: font.regular }]}>
          Escreva do seu jeito{temVoz ? ' ou toque no microfone e fale' : ''}. O app indica o profissional certo.
          {Platform.OS !== 'web' ? ' Para falar, use o microfone do teclado.' : ''}
        </Text>

        <View style={[styles.caixa, { backgroundColor: c.card, borderColor: c.border }]}>
          <TextInput
            value={frase}
            onChangeText={(v) => {
              setFrase(v);
              setResultado(null);
            }}
            placeholder="Ex.: o chuveiro queimou e preciso de alguém em Goiânia"
            placeholderTextColor={c.textMuted}
            multiline
            style={[type.body, { color: c.text, minHeight: 72, flex: 1, textAlignVertical: 'top' }]}
            accessibilityLabel="Descreva o que você precisa"
            onSubmitEditing={() => procurar()}
            blurOnSubmit
            returnKeyType="search"
          />
          {temVoz && (
            <Pressable
              onPress={falar}
              accessibilityRole="button"
              accessibilityLabel={ouvindo ? 'Parar de ouvir' : 'Falar'}
              style={[styles.mic, { backgroundColor: ouvindo ? c.danger : c.accent }]}
            >
              <Ionicons name={ouvindo ? 'stop' : 'mic'} size={22} color="#fff" />
            </Pressable>
          )}
        </View>
        {ouvindo && <Text style={[type.caption, { color: c.accent }]}>Ouvindo… pode falar.</Text>}

        <Button title="Procurar" icon="search" onPress={() => procurar()} disabled={frase.trim().length < 3} />

        {!resultado && (
          <View style={{ gap: space(1) }}>
            <Text style={[type.caption, { color: c.textMuted }]}>Exemplos</Text>
            <View style={styles.exemplos}>
              {EXEMPLOS.map((e) => (
                <Pressable
                  key={e}
                  onPress={() => {
                    setFrase(e);
                    procurar(e);
                  }}
                  style={[styles.exemplo, { borderColor: c.border, backgroundColor: c.card }]}
                  accessibilityRole="button"
                >
                  <Text style={[type.caption, { color: c.text }]}>{e}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {resultado && resultado.sugestoes.length === 0 && (
          <Text style={[type.body, { color: c.text }]}>
            Não entendi bem. Tente contar o problema com outras palavras, por exemplo: “conserto de geladeira” ou “aula de violão”.
          </Text>
        )}

        {resultado && resultado.sugestoes.length > 0 && (
          <View style={{ gap: space(1) }}>
            <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>
              {resultado.sugestoes.length > 1 ? 'Estes profissionais resolvem isso' : 'Quem resolve isso'}
              {resultado.cidade ? ` em ${resultado.cidade}` : ''}:
            </Text>
            {resultado.sugestoes.map((s) => {
              const n = quantos(s.category, s.profession, resultado.cidade);
              return (
                <Pressable
                  key={s.category + s.profession}
                  onPress={() => {
                    onEscolher(s.category, s.profession, resultado.cidade);
                    onClose();
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.opcao, { borderColor: c.border, backgroundColor: pressed ? c.surface : c.card }]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{s.profession}</Text>
                    <Text style={[type.caption, { color: c.textMuted }]}>
                      {categoryLabel(s.category)} · {n === 0 ? 'ainda sem cadastro' : n === 1 ? '1 profissional' : `${n} profissionais`}
                    </Text>
                  </View>
                  <Ionicons name="arrow-forward" size={18} color={c.accent} />
                </Pressable>
              );
            })}
            <Text style={[type.caption, { color: c.textMuted }]}>
              Não é isso? Escreva com outras palavras ou use a busca e os filtros.
            </Text>
          </View>
        )}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  caixa: { flexDirection: 'row', gap: space(1), borderWidth: 1, borderRadius: radius.md, padding: space(1.5), alignItems: 'flex-end' },
  mic: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  exemplos: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  exemplo: { borderWidth: 1, borderRadius: 999, paddingHorizontal: space(1.5), paddingVertical: space(1) },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: space(1), borderWidth: 1, borderRadius: radius.md, padding: space(1.5), minHeight: 56 },
});
