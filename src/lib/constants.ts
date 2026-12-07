import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

import { categoryOf, TAXONOMY } from './taxonomy';

type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Categorias, profissões e especialidades ficam em taxonomy.ts (3 níveis + sinônimos da busca).
 * Aqui ficam os atalhos usados pelas telas.
 */
export const CATEGORIES: { key: string; label: string; icon: IconName }[] = TAXONOMY.map(({ key, label, icon }) => ({ key, label, icon }));

/** Profissões (nível 2) de cada categoria. */
export const SPECIALTIES: Record<string, string[]> = Object.fromEntries(TAXONOMY.map((c) => [c.key, c.professions.map((p) => p.name)]));

export const categoryIcon = (key: string) => categoryOf(key)?.icon ?? 'apps-outline';

export const categoryLabel = (key: string) => categoryOf(key)?.label ?? 'Outros';

/** Motivos de denúncia. Os três primeiros são graves: o conteúdo sai do ar na hora, até a revisão humana. */
export const REPORT_CATEGORIES: { key: string; label: string }[] = [
  { key: 'menor', label: 'Envolve criança ou adolescente' },
  { key: 'conteudo_intimo', label: 'Imagem íntima ou de nudez' },
  { key: 'crime_grave', label: 'Crime grave (ódio, violência, ameaça)' },
  { key: 'golpe', label: 'Golpe ou tentativa de fraude' },
  { key: 'falso', label: 'Perfil falso ou de outra pessoa' },
  { key: 'ofensa', label: 'Conteúdo ofensivo ou impróprio' },
  { key: 'propaganda', label: 'Spam ou propaganda enganosa' },
  { key: 'outro', label: 'Outro motivo' },
];
export const REPORT_LABEL = (k: string) => REPORT_CATEGORIES.find((x) => x.key === k)?.label ?? k;


/**
 * Site do convite (a pasta site/ do projeto, publicada de graça no Netlify, Vercel ou GitHub Pages).
 * É o link que aparece azul e clicável no WhatsApp: abre uma página com o código, o botão para baixar o app
 * e o botão para abrir o convite direto no app. Troque pelo endereço onde você publicar a pasta site/.
 */
export const SITE_URL = 'https://talentosdopai.netlify.app';

// Links públicos exigidos pela Apple e pelo Google (páginas da pasta site/)
export const PRIVACY_URL = `${SITE_URL}/privacidade/`;
export const TERMS_URL = `${SITE_URL}/termos/`;
/** Pedido de exclusão de conta fora do app (exigência do Google Play) */
export const DELETE_ACCOUNT_URL = `${SITE_URL}/excluir-conta/`;
export const SUPPORT_EMAIL = 'talentosdopai@gmail.com';

/**
 * Pix dentro do app. As lojas pedem que a contribuição ao app seja feita pela compra da loja (Apple 3.1.1,
 * Google Play Billing). Por isso o Pix vem desligado no iPhone e no Android e ligado no navegador.
 * Se a loja aprovar o Pix (ou o pagamento alternativo no Brasil), troque para true.
 */
export const PIX_IN_APP = { ios: false, android: false, web: true } as const;
/** Lojas: preencha quando o app for aprovado (o link da App Store aparece no App Store Connect). */
export const APP_STORE_URL = 'https://apps.apple.com/br/app/talentos-do-pai/id0000000000';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=br.com.xpvaz.talentosdopai';

export const MAX_BANNERS = 3;

/** Tamanhos das imagens. O app reduz e comprime sozinho; abaixo do mínimo a imagem pode ficar sem nitidez. */
export const IMAGE_SPECS = {
  photo: { ratio: '1:1 (quadrada)', ideal: '800 × 800 px', minWidth: 400, saved: 800 },
  banner: { ratio: '3:1 (horizontal)', ideal: '1200 × 400 px', minWidth: 900, saved: 1200 },
} as const;
export const MAX_ACTIVITIES = 5;


/** Outros apps da XPVAZ TECH HUB, mostrados em Conta › Conheça também e no rodapé do site. */
export const OTHER_APPS: { name: string; text: string; url: string; icon: 'wallet-outline' | 'mail-open-outline' }[] = [
  { name: 'Prospere', text: 'Finanças pessoais e da família, com propósito.', url: 'https://claude.ai/artifact/SCKhf3DzEFMwv9TeH4R6LL', icon: 'wallet-outline' },
  { name: 'Cartas do Pai', text: 'Cartas devocionais De Pai para Filho.', url: 'https://claude.ai/artifact/BpUjep4Vst5Wm76hdiGYrL', icon: 'mail-open-outline' },
];
