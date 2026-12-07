/**
 * Textos legais exibidos dentro do app. O texto integral dos Termos e da Política vem de legalTexts.ts
 * (gerado por scripts/montar-textos-legais.py a partir da versão consolidada 2026-12.2 + ajustes da 2026-12.3).
 * docs/termos-de-uso.md, docs/politica-de-privacidade.md e as páginas do site são gerados do mesmo texto.
 * MINUTA PENDENTE DE VALIDAÇÃO PROFISSIONAL (advogado e contador) até a confirmação das pendências.
 */
import { LEGAL_UPDATED, LEGAL_VERSION, PRIVACY_HASH, PRIVACY_HEADER, PRIVACY_SECTIONS, TERMS_HASH, TERMS_HEADER, TERMS_SECTIONS } from './legalTexts';

export type { LegalSection } from './legalTexts';

/** Versão dos Termos e da Política. Ao mudar, o app pede um novo aceite a todos (o histórico fica guardado). */
export const TERMS_VERSION = LEGAL_VERSION;
export const PRIVACY_VERSION = LEGAL_VERSION;
export const TERMS_UPDATED = LEGAL_UPDATED;
export { PRIVACY_HASH, TERMS_HASH };
export const TERMS = TERMS_SECTIONS;
export const TERMS_INTRO = TERMS_HEADER;
export const PRIVACY = PRIVACY_SECTIONS;
export const PRIVACY_INTRO = PRIVACY_HEADER;

/**
 * Novo aceite de quem já tem conta (dossiê 2026-12.3, item 28): só depois de o advogado validar a versão e de
 * conferir que cada medida descrita existe no app. Até lá fica DESLIGADO; quem entra agora já aceita a 2026-12.3.
 * Para ligar: true (o app pede o aceite a todos com versão diferente; o aceite anterior continua no histórico).
 */
export const REQUIRE_NEW_ACCEPT = false;

/** Aviso exibido no topo dos documentos enquanto não houver validação profissional. */
export const DRAFT_NOTICE = `Versão ${LEGAL_VERSION}: minuta pendente de validação jurídica profissional.`;

/** Versões anteriores, preservadas para consulta (site: /legal/versoes/). */
export const PREVIOUS_VERSIONS = [{ version: '2026-12', path: 'legal/versoes/2026-12/' }];

// ---------- Documento 03: aceite eletrônico ----------
export const ACCEPT_TITLE = 'Bem-vindo ao Talentos do Pai!';
export const ACCEPT_INTRO =
  'Uma plataforma de conexões profissionais inspirada em valores cristãos, criada para valorizar talentos, aproximar pessoas e gerar oportunidades. Antes de continuar, leia nossos Termos de Uso e nossa Política de Privacidade.';
export const ACCEPT_TERMS = 'Li e aceito os Termos de Uso do Talentos do Pai.';
export const ACCEPT_PRIVACY = 'Declaro que tive acesso à Política de Privacidade e estou ciente das informações sobre o tratamento dos meus dados pessoais.';
export const ACCEPT_AGE = 'Declaro possuir 18 anos ou mais e confirmo que as informações fornecidas são verdadeiras.';
export const ACCEPT_MARKETING = 'Desejo receber novidades, campanhas e comunicações promocionais do Talentos do Pai. (opcional)';
export const ACCEPT_FOOTER = 'Você poderá alterar suas preferências e exercer seus direitos pelos canais disponibilizados na Plataforma. Uma iniciativa da XPVAZ TECH HUB.';

// ---------- Documento 04: aviso antes do contato com o profissional ----------
export const SAFETY_TITLE = 'Contrate com segurança';
export const SAFETY_TEXT = [
  'O Talentos do Pai aproxima você de profissionais, mas não participa da contratação, dos pagamentos ou da execução dos serviços.',
  'Antes de contratar:',
  '• Confira as referências e qualificações do profissional.',
  '• Verifique registros e habilitações, quando exigidos.',
  '• Combine preços, prazos e condições por escrito.',
  '• Confirme os dados do beneficiário antes de realizar pagamentos.',
  '• Nunca compartilhe senhas ou códigos de segurança.',
  'A aprovação de um perfil não representa certificação ou garantia dos serviços anunciados. Encontrou alguma irregularidade? Use o botão Denunciar.',
];
export const SAFETY_CONTINUE = 'Continuar para o contato';

// ---------- Documento 05: Semeie ----------
export const SEMEIE_TITLE = 'Semeie oportunidades. Ajude talentos a prosperar.';
export const SEMEIE_TEXT = [
  'O Talentos do Pai nasceu para conectar pessoas, valorizar profissionais e gerar novas oportunidades.',
  'Seu apoio voluntário contribui para a manutenção, segurança, desenvolvimento e expansão desta plataforma, permitindo que mais pessoas sejam alcançadas.',
  'A contribuição é destinada à XPVAZ TECH HUB, responsável pelo desenvolvimento do Talentos do Pai.',
  'Contribuir é uma escolha livre e não oferece privilégios, vantagens profissionais ou acesso a funcionalidades exclusivas. O apoio não constitui oferta religiosa, investimento financeiro ou participação nos resultados da empresa.',
  'Sua contribuição pode ajudar a transformar conexões em oportunidades.',
];

// ---------- Documento 06: assistente com inteligência artificial ----------
export const AI_TITLE = 'Assistente virtual Talentos do Pai';
export const AI_TEXT = [
  'Este atendimento utiliza inteligência artificial para auxiliar na solução de dúvidas e na utilização da Plataforma.',
  'As respostas podem apresentar imprecisões e não substituem orientação profissional especializada.',
  'Para sua segurança, não envie senhas, códigos de autenticação, dados bancários, documentos confidenciais ou informações pessoais sensíveis desnecessárias.',
  'As informações enviadas serão tratadas conforme nossa Política de Privacidade. Caso prefira, você poderá solicitar atendimento por um administrador.',
];

// ---------- Profissional Fundador (regulamento resumido; integral no item 16 dos Termos) ----------
export const FOUNDER_TEXT = [
  'Profissionais que se cadastrarem e forem aprovados até 30 de junho de 2027 participam do Programa Profissional Fundador.',
  'Se um dia houver cobrança pela divulgação profissional, o fundador terá 12 meses de gratuidade nas funcionalidades abrangidas, contados a partir do início da cobrança, com aviso de pelo menos 30 dias.',
  'O benefício é pessoal e intransferível. Ao fim da gratuidade não há cobrança automática: continuar depende de contratação expressa.',
];

/** Aviso curto mostrado no perfil de cada profissional. */
export const NO_LIABILITY_SHORT =
  'O Talentos do Pai apenas divulga contatos. Não participa de negociações, contratos, pagamentos ou da execução dos serviços. Combine tudo diretamente com o profissional.';

/** Declaração que o profissional aceita ao publicar o perfil. */
export const PROFESSIONAL_DECLARATION =
  'Declaro que sou o único responsável pelos serviços que ofereço, pelos preços, prazos, garantias, descontos, licenças e registros profissionais, pela veracidade do meu perfil e pelos direitos sobre as imagens que publico. Entendo que o Talentos do Pai não participa das minhas negociações.';

/** Autorização de exibição do perfil. */
export const PROFILE_CONSENT =
  'Autorizo mostrar meu perfil e meus contatos aos usuários do Talentos do Pai, conforme a Política de Privacidade.';

