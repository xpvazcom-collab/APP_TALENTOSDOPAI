import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '../components/BrandMark';
import { Button, EmptyState } from '../components/ui';
import { useAuth } from '../lib/auth';
import { appeal } from '../lib/appeal';
import { space, useColors } from '../lib/theme';

export default function Waiting() {
  const c = useColors();
  const router = useRouter();
  const { member, churchInfo, refreshMember, signOut } = useAuth();
  const [loading, setLoading] = useState(false);

  const rejected = member?.status === 'rejected';
  const suspended = member?.status === 'suspended';
  const minor = suspended && member?.age_status === 'minor';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}>
      <BrandMark size={88} />
      <EmptyState
        icon={rejected || suspended ? 'alert-circle-outline' : 'hourglass-outline'}
        title={
          suspended ? 'Conta suspensa' : rejected ? 'Entrada não aprovada' : 'Aguardando aprovação'
        }
        text={
          minor
            ? 'O Talentos do Pai é para maiores de 18 anos, e o sistema do seu celular informou idade menor. Se houver engano, toque em "Pedir revisão": um administrador vai analisar.'
            : suspended
            ? 'Sua conta foi suspensa pelo administrador. Se achar que houve engano, toque em "Pedir revisão".'
            : rejected
              ? 'O administrador não confirmou sua entrada. Se achar que houve engano, tente de novo ou escreva para talentosdopai@gmail.com.'
              : member?.kind === 'guest'
                ? `Que bom ter você aqui! ${churchInfo?.inviter_name ? `${churchInfo.inviter_name.split(' ')[0]} indicou você. ` : ''}O administrador vai confirmar sua entrada e você recebe as boas-vindas pelo WhatsApp.`
                : member?.age_status !== 'adult'
                  ? 'O sistema do seu celular não confirmou a sua idade, então um administrador vai conferir o seu cadastro antes de liberar. Isso protege a comunidade, que é só para maiores de 18 anos.'
                  : 'Seu pedido foi enviado. O administrador vai confirmar sua entrada e você recebe as boas-vindas pelo WhatsApp.'
        }
      />
      <View style={{ padding: space(3), gap: space(1.5) }}>
        {!suspended && !rejected && (
          <Button
            title="Verificar agora"
            icon="refresh"
            loading={loading}
            onPress={async () => {
              setLoading(true);
              await refreshMember();
              setLoading(false);
            }}
          />
        )}
        {rejected && <Button title="Tentar de novo" onPress={() => router.replace('/entrar')} />}
        {suspended && (
          <Button
            title="Pedir revisão"
            icon="chatbox-ellipses-outline"
            variant="secondary"
            onPress={() => appeal('conta_suspensa', { ref: member?.user_id, content: minor ? 'Suspensa pela verificação de idade do celular' : null })}
          />
        )}
        <Button title="Sair" variant="ghost" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}
