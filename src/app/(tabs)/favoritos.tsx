import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PageTop } from '../../components/HeaderLogo';
import { ProfessionalCard, ProfessionalCardSkeleton } from '../../components/ProfessionalCard';
import { Button, EmptyState } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { signedUrls } from '../../lib/images';
import { supabase, type Professional } from '../../lib/supabase';
import { space, type, useColors } from '../../lib/theme';

type Row = Pick<Professional, 'id' | 'display_name' | 'profession' | 'category' | 'city' | 'activities' | 'photo_path' | 'status' | 'rating_avg' | 'rating_count' | 'neighborhood' | 'state'>;

export default function Favorites() {
  const c = useColors();
  const router = useRouter();
  const { member } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const { data } = await supabase
          .from('favorites')
          .select('professional:professionals(id, display_name, profession, category, city, activities, photo_path, status, rating_avg, rating_count, neighborhood, state)')
          .eq('user_id', member?.user_id ?? '')
          .order('created_at', { ascending: false });
        const list = ((data ?? []) as unknown as { professional: Row | null }[])
          .map((f) => f.professional)
          .filter((p): p is Row => !!p && p.status === 'published');
        const urls = await signedUrls(list.map((r) => r.photo_path));
        if (!alive) return;
        setRows(list);
        setPhotos(urls);
        setLoading(false);
      })();
      return () => {
        alive = false;
      };
    }, [member?.user_id])
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={loading ? [] : rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: space(2.5), gap: space(1.5), flexGrow: 1 }}
        ListHeaderComponent={
          <View style={{ gap: space(1) }}>
            <PageTop />
            <Text style={[type.title, { color: c.text, marginBottom: space(1) }]}>Favoritos</Text>
          </View>
        }
        renderItem={({ item }) => (
          <ProfessionalCard
            pro={item}
            photoUrl={item.photo_path ? photos[item.photo_path] : undefined}
            onPress={() => router.push({ pathname: '/profissional/[id]', params: { id: item.id } })}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: space(1.5) }}>
              <ProfessionalCardSkeleton />
              <ProfessionalCardSkeleton />
            </View>
          ) : (
            <EmptyState
              icon="heart-outline"
              title="Nenhum favorito ainda"
              text="Toque no coração no perfil de um profissional para guardá-lo aqui."
              action={<Button title="Buscar profissionais" variant="secondary" onPress={() => router.navigate('/')} />}
            />
          )
        }
      />
    </SafeAreaView>
  );
}
