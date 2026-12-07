import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PageTop } from '../../components/HeaderLogo';
import { Button, Chip, Field, Notice } from '../../components/ui';
import { showAlert } from '../../lib/alert';
import { router } from 'expo-router';
import { PIX_IN_APP } from '../../lib/constants';
import { SEMEIE_TEXT, SEMEIE_TITLE } from '../../lib/legal';
import { copyText } from '../../lib/invite';
import { PIX_KEY_LABEL, pixCopyPaste } from '../../lib/pix';
import { IS_DEMO, supabase } from '../../lib/supabase';
import { font, radius, space, type, useColors } from '../../lib/theme';

/**
 * SEMEIE — contribuição voluntária para manter o app.
 * iPhone e Android: o padrão é a compra dentro do app (App Store / Google Play), como pedem as regras das lojas
 * para apoio ao desenvolvedor (Apple 3.1.1). Crie os produtos "consumíveis" com estes códigos nas duas lojas.
 * Pix dentro do app: ligue em PIX_IN_APP (constants.ts) só se a loja permitir. No navegador e no site, o Pix fica ligado.
 */
export const OFFERS = [
  { sku: 'oferta_10', value: 10 },
  { sku: 'oferta_25', value: 25 },
  { sku: 'oferta_50', value: 50 },
  { sku: 'oferta_100', value: 100 },
];

// a compra pela loja só existe no app instalado (não no navegador, na demonstração nem no Expo Go)
let iap: typeof import('expo-iap') | null = null;
if (Platform.OS !== 'web' && !IS_DEMO) {
  try {
    iap = require('expo-iap');
  } catch {
    iap = null;
  }
}

const OTHER = 'outro';
const brl = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

export default function Semeie() {
  const c = useColors();
  const showPix = PIX_IN_APP[Platform.OS as 'ios' | 'android' | 'web'] ?? false;
  const useStore = !!iap && !showPix;
  const [sku, setSku] = useState('oferta_25');
  const [purpose, setPurpose] = useState('');
  const [monthly, setMonthly] = useState(false);
  const [thanks, setThanks] = useState(false);
  const [custom, setCustom] = useState('');
  const [copied, setCopied] = useState(false);
  const isOther = sku === OTHER;
  const amount = isOther ? Number(custom.replace(/\./g, '').replace(',', '.')) || 0 : OFFERS.find((o) => o.sku === sku)?.value ?? 0;

  /** Pix: tocar no valor já copia o código "copia e cola" daquele valor. */
  async function copyPix(value: number) {
    if (value < 1) return showAlert('Digite o valor', 'Digite o valor da contribuição para gerar o Pix.');
    const ok = await copyText(pixCopyPaste(value));
    if (!ok) return showAlert('Não foi possível copiar', `Faça um Pix de ${brl(value)} para a chave ${PIX_KEY_LABEL}.`);
    setCopied(true);
    setTimeout(() => setCopied(false), 3500);
  }

  function pick(o: (typeof OFFERS)[number]) {
    setSku(o.sku);
    if (showPix) copyPix(o.value);
  }

  async function record(productId: string, transactionId?: string | null) {
    await supabase.rpc('record_offering', {
      p_product: productId,
      p_purpose: purpose.trim() || null,
      p_monthly: monthly,
      p_platform: Platform.OS,
      p_transaction: transactionId ?? null,
    });
    setThanks(true);
    setPurpose('');
  }

  if (thanks) {
    return (
      <SafeAreaView style={[styles.thanks, { backgroundColor: c.bg }]}>
        <Ionicons name="leaf" size={56} color={c.gold} />
        <Text style={[type.title, { color: c.text, textAlign: 'center' }]}>Obrigado por semear!</Text>
        <Text style={[type.body, { color: c.textMuted, textAlign: 'center' }]}>
          Sua contribuição ajuda a manter o Talentos do Pai no ar e a alcançar mais pessoas. Que Deus multiplique a sua semente.
        </Text>
        {monthly && <Text style={[type.caption, { color: c.goldText, textAlign: 'center' }]}>Vamos lembrar você do seu propósito no mês que vem.</Text>}
        <Button title="Contribuir de novo" variant="secondary" onPress={() => setThanks(false)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6), gap: space(2.5) }} keyboardShouldPersistTaps="handled">
          <PageTop />
          <View style={[styles.hero, { backgroundColor: c.accent }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="leaf" size={24} color={c.gold} />
              <Text style={[type.caption, { color: c.gold, letterSpacing: 1 }]}>TRANSBORDE E SEMEIE!</Text>
            </View>
            <Text style={[type.title, { color: '#FFFDF8', fontSize: 24 }]}>{SEMEIE_TITLE}</Text>
          </View>

          {/* Documento 05: texto do Semeie */}
          {SEMEIE_TEXT.map((p, i) => (
            <Text key={i} style={[type.body, { color: c.text, fontSize: 15, lineHeight: 23 }]}>
              {p}
            </Text>
          ))}
          <View style={[styles.who, { backgroundColor: c.surface }]}>
            <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Quem recebe</Text>
            <Text style={[type.body, { color: c.text, fontFamily: font.semibold, fontSize: 15 }]}>XPVAZ TECH HUB · CNPJ 53.675.210/0001-46</Text>
            <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
              Sua contribuição é opcional, e o seu acesso ao app segue nas mesmas condições.
            </Text>
          </View>

          <View style={{ gap: space(1) }}>
            <Text style={[type.caption, { color: c.text }]}>Valor da contribuição</Text>
            <View style={styles.wrap}>
              {OFFERS.map((o) => (
                <Chip key={o.sku} label={`R$ ${o.value}`} active={sku === o.sku} onPress={() => pick(o)} />
              ))}
              {showPix && <Chip label="Outro valor" icon="create-outline" active={isOther} onPress={() => setSku(OTHER)} />}
            </View>
            {isOther && (
              <Field
                label="Valor (R$)"
                value={custom}
                onChangeText={(v) => setCustom(v.replace(/[^0-9,]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="Ex.: 30,00"
                help="Digite o valor e toque em Copiar Pix copia e cola, logo abaixo."
              />
            )}
          </View>

          <Field
            label="Meu propósito (opcional)"
            value={purpose}
            onChangeText={setPurpose}
            multiline
            maxLength={300}
            placeholder="Ex.: Pela expansão do meu negócio e pela minha família."
            help="Fica guardado só para você e para a equipe do app."
          />

          <View style={[styles.switchRow, { backgroundColor: c.surface }]}>
            <Switch value={monthly} onValueChange={setMonthly} trackColor={{ true: c.accent }} />
            <Text style={[type.body, { color: c.text, flex: 1, fontSize: 15 }]}>Quero ser lembrado deste propósito todo mês</Text>
          </View>

          {showPix ? (
            <View style={[styles.pix, { backgroundColor: c.card, borderColor: c.gold }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="qr-code-outline" size={22} color={c.goldText} />
                <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>Contribuir pelo Pix</Text>
              </View>
              <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                Toque no valor e o código Pix já é copiado. Abra o app do seu banco, escolha Pix › Copia e cola e confirme.
                {amount >= 1 ? ` Valor: ${brl(amount)}.` : ''}
              </Text>
              <Button
                title={copied ? 'Código copiado' : 'Copiar Pix copia e cola'}
                icon={copied ? 'checkmark' : 'copy-outline'}
                onPress={() => copyPix(amount)}
              />
            </View>
          ) : useStore ? (
            <StoreButton iapModule={iap!} sku={sku} onPaid={record} />
          ) : (
            <View style={{ gap: space(1.5) }}>
              <Button
                title={`Apoiar este projeto · R$ ${OFFERS.find((o) => o.sku === sku)?.value}`}
                icon="leaf"
                onPress={() =>
                  IS_DEMO
                    ? record(sku, `demo-${Date.now()}`)
                    : showAlert('Disponível no app instalado', 'A contribuição é feita pela App Store ou pelo Google Play, no app baixado da loja.')
                }
              />
              {IS_DEMO && <Notice tone="info" icon="information-circle-outline" text="Demonstração: nenhum valor é cobrado." />}
            </View>
          )}

          <Button title="Agora não" variant="ghost" onPress={() => router.navigate('/')} />
          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>
            A contribuição é voluntária, vai para a manutenção do app e não dá nenhuma vantagem dentro dele. Pedidos de restituição, pagamento em duplicidade ou cobrança não reconhecida: Conta › Fale conosco ou talentosdopai@gmail.com.
            {showPix ? ' Pelo Pix, o valor vai direto para a conta do CNPJ 53.675.210/0001-46.' : ' O pagamento é processado pela App Store ou pelo Google Play.'}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Botão de compra (App Store / Google Play). Só existe no app instalado. */
function StoreButton({ iapModule, sku, onPaid }: { iapModule: typeof import('expo-iap'); sku: string; onPaid: (productId: string, tx?: string | null) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const { connected, products, fetchProducts, requestPurchase, finishTransaction } = iapModule.useIAP({
    onPurchaseSuccess: async (purchase) => {
      try {
        await finishTransaction({ purchase, isConsumable: true });
        await onPaid(purchase.productId, purchase.id);
      } finally {
        setBusy(false);
      }
    },
    onPurchaseError: (error) => {
      setBusy(false);
      if (String(error.code) !== 'user-cancelled') showAlert('Não foi possível concluir', 'Nada foi cobrado. Tente de novo em instantes.');
    },
  });

  useEffect(() => {
    if (connected) fetchProducts({ skus: OFFERS.map((o) => o.sku), type: 'in-app' }).catch(() => {});
  }, [connected, fetchProducts]);

  const product = products.find((p) => p.id === sku);
  const label = product?.displayPrice ?? `R$ ${OFFERS.find((o) => o.sku === sku)?.value}`;

  return (
    <Button
      title={`Apoiar este projeto · ${label}`}
      icon="leaf"
      loading={busy}
      disabled={!connected}
      onPress={async () => {
        setBusy(true);
        try {
          await requestPurchase({ request: { apple: { sku }, google: { skus: [sku] } }, type: 'in-app' });
        } catch {
          setBusy(false);
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space(2.5), gap: space(1) },
  who: { borderRadius: radius.md, padding: space(1.75), gap: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  pix: { borderWidth: 1.5, borderRadius: radius.lg, padding: space(2), gap: space(1.25) },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.5), borderRadius: radius.md },
  thanks: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space(4), gap: space(2) },
});
