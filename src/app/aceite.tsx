import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AcceptBoxes, acceptanceComplete, EMPTY_ACCEPTANCE, saveAcceptance, type Acceptance } from '../components/AcceptBoxes';
import { BrandMark } from '../components/BrandMark';
import { Button, Notice } from '../components/ui';
import { showAlert } from '../lib/alert';
import { useAuth } from '../lib/auth';
import { ACCEPT_FOOTER, ACCEPT_INTRO, ACCEPT_TITLE, DRAFT_NOTICE, TERMS_UPDATED, TERMS_VERSION } from '../lib/legal';
import { font, space, type, useColors } from '../lib/theme';

/** Novo aceite quando os Termos ou a Política mudam. O aceite anterior continua guardado no histórico. */
export default function Aceite() {
  const c = useColors();
  const router = useRouter();
  const { refreshMember, signOut } = useAuth();
  const [acc, setAcc] = useState<Acceptance>(EMPTY_ACCEPTANCE);
  const [busy, setBusy] = useState(false);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(3), gap: space(2) }}>
        <BrandMark size={72} />
        <Text style={[type.title, { color: c.text }]}>{ACCEPT_TITLE}</Text>
        <Text style={[type.body, { color: c.textMuted, fontSize: 15, lineHeight: 23 }]}>
          {ACCEPT_INTRO} Os documentos foram atualizados para a versão {TERMS_VERSION} ({TERMS_UPDATED}).
        </Text>
        <Notice tone="warning" icon="document-text-outline" text={DRAFT_NOTICE} />
        <AcceptBoxes value={acc} onChange={setAcc} />
        <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>{ACCEPT_FOOTER}</Text>
        <Button
          title="Aceitar e continuar"
          disabled={!acceptanceComplete(acc)}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            const { error } = await saveAcceptance(acc);
            setBusy(false);
            if (error) return showAlert('Não foi possível registrar', error.message);
            await refreshMember();
            router.replace('/');
          }}
        />
        <Button title="Sair" variant="ghost" onPress={signOut} />
      </ScrollView>
    </SafeAreaView>
  );
}
