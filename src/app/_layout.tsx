// Só os pesos usados (importar do pacote inteiro embutiria todos os 36 arquivos de fonte)
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Montserrat_400Regular } from '@expo-google-fonts/montserrat/400Regular';
import { Montserrat_500Medium } from '@expo-google-fonts/montserrat/500Medium';
import { Montserrat_600SemiBold } from '@expo-google-fonts/montserrat/600SemiBold';
import { Montserrat_700Bold } from '@expo-google-fonts/montserrat/700Bold';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AlertHost } from '../lib/alert';
import { AuthProvider, useAuth } from '../lib/auth';
import { REQUIRE_NEW_ACCEPT, TERMS_VERSION } from '../lib/legal';
import { HeaderLogo } from '../components/HeaderLogo';
import { usePushNotifications } from '../lib/push';
import { useAccessLog } from '../lib/access';
import { checkAge, recordAge } from '../lib/age';
import { useColors } from '../lib/theme';

// mantém a tela de abertura até as fontes da marca carregarem
SplashScreen.preventAutoHideAsync().catch(() => {});

const PUBLIC_ROUTES = ['login', 'verificar', 'convite'];
const GATE_ROUTES = ['entrar', 'aguardando'];
const OPEN_ROUTES = ['termos', 'privacidade']; // abre logado ou não

/** Leva cada pessoa para a tela certa conforme o login e a aprovação. */
function Gate() {
  const { ready, session, member, refreshMember } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const c = useColors();
  const first = segments[0] ?? '';
  usePushNotifications(member?.status === 'approved');
  useAccessLog(!!session);

  // Quem já tinha cadastro antes da verificação de idade: pergunta uma vez ao sistema do celular
  const ageChecked = !!member?.age_checked_at;
  useEffect(() => {
    if (!member || ageChecked) return;
    let alive = true;
    (async () => {
      const r = await checkAge();
      await recordAge(r);
      if (alive) refreshMember();
    })();
    return () => {
      alive = false;
    };
  }, [member?.user_id, ageChecked]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready) return;
    if (OPEN_ROUTES.includes(first)) return;
    if (!session) {
      if (!PUBLIC_ROUTES.includes(first)) router.replace('/login');
      return;
    }
    if (!member) {
      if (first !== 'entrar') router.replace('/entrar');
      return;
    }
    if (member.status !== 'approved') {
      if (!GATE_ROUTES.includes(first) && first !== 'contestar') router.replace('/aguardando');
      return;
    }
    // Termos novos: pede o aceite antes de continuar
    if (!member.terms_version || (REQUIRE_NEW_ACCEPT && member.terms_version !== TERMS_VERSION)) {
      if (first !== 'aceite') router.replace('/aceite');
      return;
    }
    if (PUBLIC_ROUTES.includes(first) || GATE_ROUTES.includes(first) || first === 'aceite') router.replace('/');
  }, [ready, session, member, first, router]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.accent,
        headerTitleStyle: { color: c.text },
        contentStyle: { backgroundColor: c.bg },
        headerBackButtonDisplayMode: 'minimal',
        // logo do Talentos do Pai em todas as telas: tocar leva à página inicial (Buscar)
        headerRight: () => <HeaderLogo width={92} />,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="verificar" options={{ title: '' }} />
      <Stack.Screen name="entrar" options={{ title: '', headerBackVisible: false }} />
      <Stack.Screen name="aguardando" options={{ headerShown: false }} />
      <Stack.Screen name="profissional/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="convites" options={{ title: 'Convidar pessoas' }} />
      <Stack.Screen name="convite/[codigo]" options={{ headerShown: false }} />
      <Stack.Screen name="avisos" options={{ title: 'Avisos' }} />
      <Stack.Screen name="novo-aviso" options={{ title: 'Novo aviso' }} />
      <Stack.Screen name="fale-conosco" options={{ title: 'Fale conosco' }} />
      <Stack.Screen name="contestar" options={{ headerShown: false }} />
      <Stack.Screen name="sobre" options={{ title: 'Sobre o Talentos do Pai' }} />
      <Stack.Screen name="seguranca" options={{ title: 'Segurança e privacidade' }} />
      <Stack.Screen name="aceite" options={{ headerShown: false }} />
      <Stack.Screen name="leitura/[livro]/[capitulo]" options={{ title: 'Bíblia' }} />
      <Stack.Screen name="plano/[id]" options={{ title: 'Plano de estudo' }} />
      <Stack.Screen name="mensagens-prontas" options={{ title: 'Mensagens prontas' }} />
      <Stack.Screen name="termos" options={{ title: 'Termos de uso' }} />
      <Stack.Screen name="privacidade" options={{ title: 'Política de privacidade' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_400Regular_Italic,
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError]);

  // se a fonte falhar, segue com a do sistema em vez de travar na abertura
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AuthProvider>
          <Gate />
          <AlertHost />
          <StatusBar style="auto" />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
