import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { createDemoClient } from './demo';

/** EXPO_PUBLIC_DEMO=1 roda o app com dados de exemplo, sem servidor. */
export const IS_DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
/** Avisos de "Demonstração" nas telas (desligue com EXPO_PUBLIC_DEMO_HINTS=0 para tirar prints da loja). */
export const SHOW_DEMO_HINTS = IS_DEMO && process.env.EXPO_PUBLIC_DEMO_HINTS !== '0';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

if (!IS_DEMO && (!url || !anonKey)) {
  console.warn('Configure EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY no arquivo .env');
}

const realClient = () =>
  createClient(url, anonKey, {
    auth: {
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

export const supabase = IS_DEMO
  ? (createDemoClient() as unknown as ReturnType<typeof realClient>)
  : realClient();

// Renova o login só com o app aberto (recomendação do Supabase para React Native)
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

export type Member = {
  user_id: string;
  church_id: string;
  full_name: string;
  phone: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  role: 'member' | 'assistant' | 'super_admin';
  kind: 'member' | 'guest';
  invited_by: string | null;
  congregation_id: string | null;
  /** auxiliar liberado pelo administrador geral para enviar avisos */
  can_message?: boolean;
  /** permissões do administrador auxiliar (marcadas pelo administrador geral) */
  perm_approve?: boolean;
  perm_moderate?: boolean;
  perm_delete?: boolean;
  perm_feedback?: boolean;
  perm_phone?: boolean;
  confidentiality_accepted_at?: string | null;
  terms_version?: string | null;
  terms_accepted_at?: string | null;
  /** entrou antes da data-limite: "Profissional fundador" (ganha meses grátis quando a cobrança começar) */
  founder?: boolean;
  /** sinal de idade do sistema do celular (Apple/Google): adult, minor ou unknown */
  age_status?: 'adult' | 'minor' | 'unknown' | null;
  age_checked_at?: string | null;
  /** autorização opcional para novidades (pode ser revogada em Conta) */
  marketing_opt_in?: boolean;
  created_at?: string;
};

/** Colunas que o app lê do cadastro. O celular não vem aqui: é lido pela função member_phone (mascarado para quem não tem permissão). */
export const MEMBER_COLS =
  'user_id, church_id, full_name, status, role, kind, invited_by, congregation_id, can_message, created_at, perm_approve, perm_moderate, perm_delete, perm_feedback, perm_phone, confidentiality_accepted_at, terms_version, terms_accepted_at, founder, age_status, age_checked_at, marketing_opt_in';

/** Colunas do perfil que o app lê direto. WhatsApp, telefone e e-mail NÃO vêm aqui: saem só pela
 * função professional_contacts (com limite por hora, contra cópia da base) ou my_professional (o próprio). */
export const PRO_COLS =
  'id, user_id, church_id, display_name, photo_path, banner_paths, profession, category, specialty, activities, description, city, instagram, linkedin, website, registration, consent, visible_to_guests, congregation_id, show_congregation, address, maps_url, cep, street, address_number, complement, discount_pct, moderation_note, terms_accepted_at, services, person_type, service_mode, availability, state, neighborhood, rating_avg, rating_service, rating_quality, rating_count, status, reject_reason, created_at, updated_at';

export type Perm = 'approve' | 'moderate' | 'delete' | 'feedback' | 'phone' | 'message';

/** O administrador geral pode tudo; o auxiliar, só o que foi marcado. */
export function hasPerm(m: Member | null | undefined, p: Perm) {
  if (!m || m.status !== 'approved') return false;
  if (m.role === 'super_admin') return true;
  if (m.role !== 'assistant') return false;
  const map: Record<Perm, boolean | undefined> = {
    approve: m.perm_approve,
    moderate: m.perm_moderate,
    delete: m.perm_delete,
    feedback: m.perm_feedback,
    phone: m.perm_phone,
    message: m.can_message,
  };
  return !!map[p];
}

export const PERM_LABEL: { key: Exclude<Perm, 'message'> | 'message'; label: string; help: string }[] = [
  { key: 'approve', label: 'Aprovar entradas e perfis', help: 'Aceita ou recusa quem quer entrar e publica perfis.' },
  { key: 'moderate', label: 'Moderar', help: 'Oculta perfis, avaliações e imagens; trata denúncias e a fila do robô.' },
  { key: 'delete', label: 'Excluir cadastros', help: 'Suspende e exclui usuários e atende pedidos de exclusão.' },
  { key: 'message', label: 'Enviar avisos', help: 'Manda avisos para todos ou para um grupo.' },
  { key: 'feedback', label: 'Responder mensagens', help: 'Responde o Fale conosco.' },
  { key: 'phone', label: 'Ver celulares', help: 'Vê o celular completo (sem isso aparece •••• 4321).' },
];

/** Configurações da plataforma, editadas pelo administrador geral. */
export type PlatformSettings = {
  require_admin_mfa: boolean;
  /** liberação automática pelo robô (entradas com idade confirmada e perfis sem termos suspeitos) */
  auto_approve?: boolean;
  welcome_video_url: string | null;
  bible_url: string | null;
  instagram: string | null;
  youtube: string | null;
  facebook: string | null;
  whatsapp: string | null;
  website: string | null;
};

export type Invite = {
  id: string;
  code: string;
  church_id: string;
  inviter_id: string | null;
  invitee_name: string | null;
  used_by: string | null;
  used_at: string | null;
  revoked: boolean;
  expires_at: string;
  created_at: string;
};

export type ChurchInfo = {
  name: string;
  welcome_message: string | null;
  inviter_name: string | null;
  congregation_id: string | null;
  congregation_name: string | null;
};

export type Congregation = {
  id: string;
  church_id: string;
  name: string;
  is_main: boolean;
  pastor_name: string | null;
  address: string | null;
  maps_url: string | null;
  instagram: string | null;
  whatsapp: string | null;
  service_times: string | null;
};

export type RemovalRequest = {
  id: string;
  kind?: 'remocao' | 'exclusao_conta';
  due_at?: string | null;
  church_id: string;
  member_id: string;
  requested_by: string | null;
  reason: string;
  status: 'pending' | 'approved' | 'denied';
  decided_by: string | null;
  decision_note: string | null;
  decided_at: string | null;
  created_at: string;
};

export type AdminLogEntry = {
  id: number;
  church_id: string;
  actor_name: string | null;
  action: string;
  target_name: string | null;
  details: string | null;
  created_at: string;
};

export type Church = { id: string; name: string; city: string | null; code: string; welcome_message: string | null };

export const isSuperAdminRole = (m?: Member | null) => !!m && m.status === 'approved' && m.role === 'super_admin';

/** Equipe: administrador geral ou auxiliar (veem a aba Admin). */
export const isAdminRole = (m?: Member | null) =>
  !!m && m.status === 'approved' && (m.role === 'super_admin' || m.role === 'assistant');

export const ROLE_LABEL: Record<Member['role'], string> = {
  super_admin: 'Administrador geral',
  assistant: 'Administrador auxiliar',
  member: 'Membro',
};

export type Professional = {
  id: string;
  user_id: string;
  church_id: string;
  display_name: string;
  photo_path: string | null;
  banner_paths: string[];
  profession: string;
  category: string;
  specialty: string | null;
  activities: string[];
  description: string | null;
  whatsapp: string;
  phone: string | null;
  email: string;
  city: string | null;
  instagram: string | null;
  linkedin: string | null;
  website: string | null;
  registration: string | null;
  consent: boolean;
  visible_to_guests: boolean;
  congregation_id: string | null;
  show_congregation: boolean;
  address: string | null;
  maps_url: string | null;
  cep?: string | null;
  street?: string | null;
  address_number?: string | null;
  complement?: string | null;
  /** desconto para quem vem do Talentos do Pai (0 = sem desconto) */
  discount_pct?: number;
  moderation_note?: string | null;
  terms_accepted_at: string | null;
  /** nível 3: especialidades e serviços (vários) */
  services: string[];
  person_type: 'pessoa' | 'empresa';
  service_mode: 'presencial' | 'online' | 'ambos';
  availability: string[];
  state: string | null;
  neighborhood: string | null;
  /** reputação (média de atendimento e qualidade), calculada pelo banco */
  rating_avg?: number;
  rating_service?: number;
  rating_quality?: number;
  rating_count?: number;
  status: 'draft' | 'pending' | 'published' | 'rejected' | 'hidden';
  reject_reason: string | null;
  updated_at: string;
};

export type Review = {
  professional_id: string;
  user_id: string;
  service: number;
  quality: number;
  comment: string | null;
  hidden: boolean;
  created_at: string;
  updated_at: string;
};

export type Feedback = {
  id: string;
  church_id: string;
  user_id: string;
  target: 'church' | 'platform';
  kind: 'sugestao' | 'duvida' | 'problema' | 'elogio' | 'outro';
  message: string;
  status: 'open' | 'answered' | 'closed';
  reply: string | null;
  replied_by_name: string | null;
  replied_at: string | null;
  reply_seen: boolean;
  created_at: string;
};
