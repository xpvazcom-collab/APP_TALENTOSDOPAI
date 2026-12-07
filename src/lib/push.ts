import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { IS_DEMO, supabase } from './supabase';

// Notificações só existem no celular (não no navegador nem na demonstração)
const ENABLED = Platform.OS !== 'web' && !IS_DEMO;
type NotificationsModule = typeof import('expo-notifications');
const Notifications: NotificationsModule | null = ENABLED ? require('expo-notifications') : null;

Notifications?.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Pede permissão e guarda o endereço de notificação deste aparelho. */
async function register() {
  if (!Notifications) return;
  const Device: typeof import('expo-device') = require('expo-device');
  if (!Device.isDevice) return; // simulador não recebe notificação
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Avisos', importance: Notifications.AndroidImportance.HIGH });
  }
  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return;
  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) return; // aparece depois do primeiro "eas build"
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await supabase.rpc('save_push_token', { p_token: token, p_platform: Platform.OS });
}

/** Liga as notificações quando a pessoa já foi aprovada; tocar na notificação abre a caixa de Avisos. */
export function usePushNotifications(approved: boolean) {
  useEffect(() => {
    if (!Notifications || !approved) return;
    register().catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      if (r.notification.request.content.data?.type === 'aviso') router.push('/avisos');
    });
    return () => sub.remove();
  }, [approved]);
}
