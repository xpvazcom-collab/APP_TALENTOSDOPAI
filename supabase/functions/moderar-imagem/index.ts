// Função do servidor (Supabase Edge Function): robô de moderação de imagens com o Google Cloud Vision (SafeSearch).
// Publicar: npx supabase functions deploy moderar-imagem
// Segredo: npx supabase secrets set GOOGLE_VISION_KEY=...   (chave de API do Google Cloud com a Cloud Vision API ativada)
// O app chama depois de salvar o perfil, com as imagens novas. A imagem só aparece para os outros depois de liberada.
// Sem a chave configurada, nada acontece: as imagens ficam na fila do administrador (Admin › Robô).
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// probabilidades do Vision: UNKNOWN, VERY_UNLIKELY, UNLIKELY, POSSIBLE, LIKELY, VERY_LIKELY
const RANK: Record<string, number> = { UNKNOWN: 0, VERY_UNLIKELY: 1, UNLIKELY: 2, POSSIBLE: 3, LIKELY: 4, VERY_LIKELY: 5 };

function verdict(s: Record<string, string>) {
  const adult = RANK[s.adult] ?? 0;
  const racy = RANK[s.racy] ?? 0;
  const violence = RANK[s.violence] ?? 0;
  if (adult >= 4 || violence >= 4) return { status: 'rejected', reason: adult >= 4 ? 'Conteúdo adulto' : 'Violência' };
  if (adult === 3 || racy >= 4 || violence === 3) return { status: 'pending', reason: 'O robô ficou em dúvida' };
  return { status: 'approved', reason: null };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const key = Deno.env.get('GOOGLE_VISION_KEY');
    if (!key) return Response.json({ checked: 0 }, { headers: cors });
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const { data: who } = await admin.auth.getUser(jwt);
    if (!who?.user) return new Response('não autenticado', { status: 401, headers: cors });

    // só as imagens da própria pessoa que ainda esperam análise
    const { data: rows } = await admin.from('image_reviews').select('path').eq('user_id', who.user.id).eq('status', 'pending').is('checked_by', null).limit(5);
    let checked = 0;
    for (const r of rows ?? []) {
      const { data: file } = await admin.storage.from('profiles').download(r.path);
      if (!file) continue;
      const bytes = new Uint8Array(await file.arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const res = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${key}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ requests: [{ image: { content: btoa(bin) }, features: [{ type: 'SAFE_SEARCH_DETECTION' }] }] }),
      });
      if (!res.ok) continue;
      const out = await res.json();
      const s = out?.responses?.[0]?.safeSearchAnnotation;
      if (!s) continue;
      const v = verdict(s);
      await admin
        .from('image_reviews')
        .update({ status: v.status, reason: v.reason, labels: s, checked_by: 'robo', checked_at: new Date().toISOString() })
        .eq('path', r.path);
      if (v.status === 'rejected') {
        // tira a imagem do perfil e registra na auditoria
        const { data: p } = await admin.from('professionals').select('id, photo_path, banner_paths, church_id, display_name').eq('user_id', who.user.id).maybeSingle();
        if (p) {
          await admin
            .from('professionals')
            .update({ photo_path: p.photo_path === r.path ? null : p.photo_path, banner_paths: (p.banner_paths as string[]).filter((x) => x !== r.path) })
            .eq('id', p.id);
          await admin.from('admin_log').insert({ church_id: p.church_id, actor_name: 'Robô de moderação', action: 'recusou uma imagem de', target_name: p.display_name, details: v.reason });
        }
      }
      checked++;
    }
    return Response.json({ checked }, { headers: cors });
  } catch {
    return Response.json({ checked: 0 }, { headers: cors });
  }
});
