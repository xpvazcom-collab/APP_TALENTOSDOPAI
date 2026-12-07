import Ionicons from '@expo/vector-icons/Ionicons';
import Tabs from 'expo-router/js-tabs';
import { Platform } from 'react-native';
import { usePendingCount } from '../../lib/admin';
import { useAuth } from '../../lib/auth';
import { useUnseenReplies } from '../../lib/feedback';
import { openUrl } from '../../lib/format';
import { usePlatformSettings } from '../../lib/settings';
import { font, useColors } from '../../lib/theme';

export default function TabsLayout() {
  const c = useColors();
  const { isGuest, isAdmin, member } = useAuth();
  const pending = usePendingCount(isAdmin);
  const replies = useUnseenReplies(member?.user_id);
  const settings = usePlatformSettings();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: {
          backgroundColor: c.bg,
          borderTopColor: c.border,
          ...(Platform.OS === 'web' ? { height: 64, paddingBottom: 8, paddingTop: 6 } : {}),
        },
        tabBarLabelStyle: { fontSize: 11.5, fontFamily: font.semibold, lineHeight: 16 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Buscar', tabBarIcon: ({ color, size }) => <Ionicons name="search" size={size} color={color} /> }}
      />
      {/* Bíblia: abre o Palavras do Pai quando o link estiver configurado; sem link, abre a Bíblia do próprio app */}
      <Tabs.Screen
        name="biblia"
        listeners={{
          tabPress: (e) => {
            if (settings.bible_url) {
              e.preventDefault();
              openUrl(settings.bible_url);
            }
          },
        }}
        options={{ title: 'Bíblia', tabBarIcon: ({ color, size }) => <Ionicons name="book-outline" size={size} color={color} /> }}
      />
      <Tabs.Screen
        name="semeie"
        options={{
          title: 'Semeie',
          tabBarActiveTintColor: c.goldText,
          tabBarIcon: ({ size }) => <Ionicons name="leaf" size={size} color={c.gold} />,
        }}
      />
      {/* favoritos abre pelo coração na tela inicial */}
      <Tabs.Screen name="favoritos" options={{ title: 'Favoritos', href: null }} />
      {/* convidados buscam e contratam; só membros publicam perfil */}
      <Tabs.Screen
        name="meu-perfil"
        options={{
          title: 'Meu perfil',
          href: isGuest ? null : undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="briefcase-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          title: 'Admin',
          href: isAdmin ? undefined : null,
          tabBarBadge: pending > 0 ? pending : undefined,
          tabBarBadgeStyle: { backgroundColor: c.gold, color: '#1F3A2A', fontFamily: font.bold, fontSize: 11 },
          tabBarIcon: ({ color, size }) => <Ionicons name="shield-checkmark-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="conta"
        options={{
          title: 'Conta',
          tabBarBadge: replies > 0 ? replies : undefined,
          tabBarBadgeStyle: { backgroundColor: c.gold, color: '#1F3A2A', fontFamily: font.bold, fontSize: 11 },
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
