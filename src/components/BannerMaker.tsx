// Gerador de banner (1200 × 400): o profissional escreve a frase, escolhe um estilo e o app monta a imagem.
// Sem custo: a imagem é desenhada no próprio aparelho (no navegador pelo canvas; no celular, foto da prévia).
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { showAlert } from '../lib/alert';
import type { PickedImage } from '../lib/images';
import { font, radius, space, type, useColors } from '../lib/theme';
import { Button, Field, SectionTitle } from './ui';

type Estilo = { id: string; nome: string; fundo: string; faixa: string; titulo: string; texto: string };

const ESTILOS: Estilo[] = [
  { id: 'verde', nome: 'Verde', fundo: '#2E5B3F', faixa: '#D4AF7A', titulo: '#FFFFFF', texto: '#F1E6CC' },
  { id: 'creme', nome: 'Creme', fundo: '#F8F4E9', faixa: '#2E5B3F', titulo: '#1F3A2A', texto: '#6B5427' },
  { id: 'dourado', nome: 'Dourado', fundo: '#D4AF7A', faixa: '#2E5B3F', titulo: '#1F3A2A', texto: '#24332A' },
  { id: 'noite', nome: 'Noite', fundo: '#24332A', faixa: '#D4AF7A', titulo: '#F8F4E9', texto: '#E3C893' },
];

const W = 1200;
const H = 400;
const MAX_TITULO = 48;
const MAX_LINHA = 60;

/** Frases prontas a partir da profissão e da cidade (sem custo, sem internet). */
function sugestoes(profissao: string, cidade: string) {
  const p = profissao.trim() || 'Serviços';
  const c = cidade.trim();
  return [
    { titulo: `${p} com qualidade e compromisso`, linha: c ? `Atendo ${c} e região` : 'Orçamento sem compromisso' },
    { titulo: `${p} de confiança`, linha: 'Peça seu orçamento pelo WhatsApp' },
    { titulo: 'Seu projeto em boas mãos', linha: c ? `${p} · ${c}` : p },
    { titulo: 'Trabalho bem-feito, do começo ao fim', linha: `${p}${c ? ` em ${c}` : ''}` },
  ].map((s) => ({ titulo: s.titulo.slice(0, MAX_TITULO), linha: s.linha.slice(0, MAX_LINHA) }));
}

/** Quebra o título em até 2 linhas que caibam na largura. */
function quebrar(ctx: CanvasRenderingContext2D, texto: string, largura: number) {
  const palavras = texto.split(/\s+/);
  const linhas: string[] = [];
  let atual = '';
  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width > largura && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = teste;
  }
  if (atual) linhas.push(atual);
  return linhas.slice(0, 2);
}

/** Navegador: desenha direto num canvas de 1200 × 400. */
async function desenharWeb(e: Estilo, titulo: string, linha: string): Promise<string> {
  if (typeof document !== 'undefined' && (document as any).fonts?.ready) await (document as any).fonts.ready;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = e.fundo;
  ctx.fillRect(0, 0, W, H);
  // faixas finas em cima e embaixo (fora da área de texto)
  ctx.fillStyle = e.faixa;
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 10, W, 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // o texto fica no miolo (800 px), porque as bordas podem ser cortadas
  let tam = 64;
  ctx.font = `600 ${tam}px ${font.display}, Georgia, serif`;
  let linhas = quebrar(ctx, titulo, 800);
  if (linhas.length > 1) {
    tam = 54;
    ctx.font = `600 ${tam}px ${font.display}, Georgia, serif`;
    linhas = quebrar(ctx, titulo, 800);
  }
  const alturaTitulo = linhas.length * tam * 1.15;
  const total = alturaTitulo + (linha ? 56 : 0);
  let y = H / 2 - total / 2 + (tam * 1.15) / 2;
  ctx.fillStyle = e.titulo;
  for (const l of linhas) {
    ctx.fillText(l, W / 2, y);
    y += tam * 1.15;
  }
  if (linha) {
    ctx.fillStyle = e.faixa;
    ctx.fillRect(W / 2 - 40, y - tam * 0.45, 80, 4);
    ctx.font = `500 30px ${font.medium}, Arial, sans-serif`;
    ctx.fillStyle = e.texto;
    ctx.fillText(linha, W / 2, y + 14);
  }
  return cv.toDataURL('image/jpeg', 0.88);
}

export function BannerMaker({
  visible,
  onClose,
  onDone,
  profissao,
  cidade,
}: {
  visible: boolean;
  onClose: () => void;
  onDone: (img: PickedImage) => void;
  profissao: string;
  cidade: string;
}) {
  const c = useColors();
  const preview = useRef<View>(null);
  const [estilo, setEstilo] = useState<Estilo>(ESTILOS[0]);
  const [titulo, setTitulo] = useState('');
  const [linha, setLinha] = useState('');
  const [gerando, setGerando] = useState(false);
  const ideias = sugestoes(profissao, cidade);

  async function gerar() {
    const t = titulo.trim();
    if (!t) {
      showAlert('Escreva a frase', 'Digite a frase principal do banner ou toque numa das ideias.');
      return;
    }
    setGerando(true);
    try {
      let uri: string;
      if (Platform.OS === 'web') {
        uri = await desenharWeb(estilo, t, linha.trim());
      } else {
        uri = await captureRef(preview, { format: 'jpg', quality: 0.9, width: W, height: H, result: 'tmpfile' });
      }
      const out = await manipulateAsync(uri, [], { compress: 0.8, format: SaveFormat.JPEG, base64: true });
      if (!out.base64) throw new Error('sem imagem');
      onDone({ uri: out.uri, base64: out.base64, width: out.width, height: out.height, originalWidth: W, originalHeight: H });
      onClose();
    } catch {
      showAlert('Não foi possível criar', 'Tente de novo. Se continuar, envie uma imagem pronta em "Adicionar banner".');
    } finally {
      setGerando(false);
    }
  }

  const temLinha = linha.trim().length > 0;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(2.5), gap: space(2), paddingBottom: space(6) }}>
        <Text style={[type.title, { color: c.text, fontFamily: font.display }]}>Criar banner</Text>
        <Text style={[type.body, { color: c.textMuted, fontFamily: font.regular }]}>
          Escreva a frase, escolha as cores e veja como fica. O app monta a imagem no tamanho certo, com o texto no centro.
        </Text>

        {/* prévia: proporção 3:1, a mesma do perfil */}
        <View ref={preview} collapsable={false} style={[styles.previa, { backgroundColor: estilo.fundo }]}>
          <View style={[styles.faixa, { top: 0, backgroundColor: estilo.faixa }]} />
          <View style={[styles.faixa, { bottom: 0, backgroundColor: estilo.faixa }]} />
          <View style={styles.miolo}>
            <Text
              numberOfLines={2}
              adjustsFontSizeToFit
              style={{ color: estilo.titulo, fontFamily: font.display, fontSize: titulo.length > 24 ? 19 : 23, textAlign: 'center', lineHeight: titulo.length > 24 ? 22 : 27 }}
            >
              {titulo.trim() || 'Sua frase aparece aqui'}
            </Text>
            {temLinha && (
              <>
                <View style={[styles.traco, { backgroundColor: estilo.faixa }]} />
                <Text numberOfLines={1} style={{ color: estilo.texto, fontFamily: font.medium, fontSize: 11, textAlign: 'center' }}>
                  {linha.trim()}
                </Text>
              </>
            )}
          </View>
        </View>

        <SectionTitle>Ideias de frase</SectionTitle>
        <View style={{ gap: space(1) }}>
          {ideias.map((s, i) => (
            <Pressable
              key={i}
              onPress={() => {
                setTitulo(s.titulo);
                setLinha(s.linha);
              }}
              style={[styles.ideia, { borderColor: c.border, backgroundColor: c.card }]}
              accessibilityRole="button"
              accessibilityLabel={`Usar a frase ${s.titulo}`}
            >
              <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{s.titulo}</Text>
              <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{s.linha}</Text>
            </Pressable>
          ))}
        </View>

        <Field label="Frase principal" required value={titulo} onChangeText={(v) => setTitulo(v.slice(0, MAX_TITULO))} placeholder="Ex.: Elétrica residencial e predial" maxLength={MAX_TITULO} help={`${titulo.length}/${MAX_TITULO}`} />
        <Field label="Segunda linha (opcional)" value={linha} onChangeText={(v) => setLinha(v.slice(0, MAX_LINHA))} placeholder="Ex.: Atendo Goiânia e região" maxLength={MAX_LINHA} help="Não coloque telefone: o botão do WhatsApp já fica no seu perfil." />

        <SectionTitle>Cores</SectionTitle>
        <View style={styles.estilos}>
          {ESTILOS.map((e) => (
            <Pressable
              key={e.id}
              onPress={() => setEstilo(e)}
              style={[styles.estilo, { backgroundColor: e.fundo, borderColor: estilo.id === e.id ? c.accent : c.border, borderWidth: estilo.id === e.id ? 3 : 1 }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: estilo.id === e.id }}
              accessibilityLabel={`Estilo ${e.nome}`}
            >
              <Text style={{ color: e.titulo, fontFamily: font.semibold, fontSize: 13 }}>{e.nome}</Text>
            </Pressable>
          ))}
        </View>

        <Button title="Usar este banner" icon="checkmark" onPress={gerar} loading={gerando} />
        <Button title="Cancelar" variant="ghost" onPress={onClose} />
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  previa: { width: '100%', aspectRatio: 3, borderRadius: radius.md, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  faixa: { position: 'absolute', left: 0, right: 0, height: '2.5%' },
  miolo: { width: '66%', alignItems: 'center', gap: 4 },
  traco: { width: 26, height: 2, borderRadius: 1, marginVertical: 2 },
  ideia: { borderWidth: 1, borderRadius: radius.md, padding: space(1.5), gap: 2 },
  estilos: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  estilo: { width: 84, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
