-- =====================================================================
-- Talentos do Pai — banco de dados (Supabase / Postgres)
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode rodar de novo para atualizar.
-- =====================================================================

-- ---------- Tabelas ----------

create table if not exists public.churches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text,
  code text not null unique,            -- código que o membro digita para entrar
  welcome_message text,                  -- boas-vindas mostradas aos convidados
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  church_id uuid not null references public.churches(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  phone text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'suspended')),
  role text not null default 'member'
    check (role in ('member', 'congregation_pastor', 'church_admin', 'super_admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.members(user_id) on delete cascade,
  church_id uuid not null references public.churches(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 60),
  photo_path text,
  banner_paths text[] not null default '{}' check (coalesce(array_length(banner_paths, 1), 0) <= 3),
  profession text not null,              -- como a pessoa se apresenta (ex.: Advogada trabalhista)
  category text not null,                -- nível 1 (ex.: juridico)
  specialty text,                        -- nível 2, da lista do app (ex.: Advogado)
  activities text[] not null default '{}' check (coalesce(array_length(activities, 1), 0) <= 5),
  description text check (char_length(description) <= 500),
  whatsapp text not null,
  phone text,
  email text not null,
  city text,
  instagram text,
  linkedin text,
  website text,
  registration text,                     -- CREA, CRM, OAB...
  consent boolean not null default false,
  status text not null default 'pending'
    check (status in ('draft', 'pending', 'published', 'rejected', 'hidden')),
  reject_reason text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint consent_required check (consent = true)
);

create index if not exists professionals_church_status_idx on public.professionals (church_id, status);

-- Para quem já rodou uma versão anterior deste arquivo:
alter table public.professionals add column if not exists specialty text;
alter table public.churches add column if not exists welcome_message text;

-- Membro ou convidado (pessoa de confiança indicada por um membro, que não é da igreja)
alter table public.members add column if not exists kind text not null default 'member';
alter table public.members drop constraint if exists members_kind_check;
alter table public.members add constraint members_kind_check check (kind in ('member', 'guest'));
alter table public.members add column if not exists invited_by uuid references public.members(user_id) on delete set null;

-- Cada profissional escolhe se também aparece para convidados (consentimento separado, LGPD)
alter table public.professionals add column if not exists visible_to_guests boolean not null default false;

create table if not exists public.favorites (
  user_id uuid not null references public.members(user_id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, professional_id)
);

create table if not exists public.blocks (
  user_id uuid not null references public.members(user_id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, professional_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.members(user_id) on delete set null,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  reason text not null,
  details text check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);

-- Congregações (sede e congregações) de cada igreja, com pastor, endereço e redes
create table if not exists public.congregations (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  is_main boolean not null default false,        -- sede
  pastor_name text,
  address text,
  maps_url text,                                 -- link do Google Maps
  instagram text,
  whatsapp text,
  service_times text,                            -- ex.: Domingo 18h · Quarta 19h30
  created_at timestamptz not null default now()
);
create index if not exists congregations_church_idx on public.congregations (church_id);

alter table public.members add column if not exists congregation_id uuid references public.congregations(id) on delete set null;

-- Papéis (segurança):
--   super_admin = Administrador geral (tudo; único que nomeia e remove auxiliares)
--   assistant   = Administrador auxiliar (faz só o que o administrador geral marcou nas permissões abaixo)
--   member      = Membro ou convidado (kind diz qual)
-- O app não é mais ligado a uma igreja: "churches" virou a comunidade da plataforma (normalmente uma só, is_default).
alter table public.churches add column if not exists is_default boolean not null default false;
alter table public.members add column if not exists perm_approve boolean not null default false;   -- aprovar ou recusar entradas e perfis
alter table public.members add column if not exists perm_moderate boolean not null default false;  -- ocultar perfis, avaliações e imagens
alter table public.members add column if not exists perm_delete boolean not null default false;    -- suspender e excluir cadastros de usuários
alter table public.members add column if not exists perm_feedback boolean not null default false;  -- responder as mensagens dos usuários
alter table public.members add column if not exists perm_phone boolean not null default false;     -- ver o celular completo dos usuários
alter table public.members add column if not exists confidentiality_accepted_at timestamptz;       -- termo de confidencialidade do auxiliar
alter table public.members add column if not exists terms_version text;                            -- versão dos Termos aceita
alter table public.members add column if not exists terms_accepted_at timestamptz;
alter table public.members drop constraint if exists members_role_check;
-- versões anteriores: pastor presidente e pastor de congregação viram auxiliares (aprovar, moderar e responder)
update public.members set role = 'assistant', perm_approve = true, perm_moderate = true, perm_feedback = true
 where role in ('church_admin', 'congregation_pastor');
alter table public.members add constraint members_role_check check (role in ('member', 'assistant', 'super_admin'));

-- Configurações da plataforma (uma linha só): editadas pelo administrador geral, lidas pelo app
create table if not exists public.platform_settings (
  id int primary key default 1 check (id = 1),
  require_admin_mfa boolean not null default true,   -- exigir o segundo código (autenticador) dos administradores
  welcome_video_url text,                              -- vídeo de boas-vindas mandado pelo WhatsApp
  bible_url text,                                      -- link do Palavras do Pai (aba Bíblia)
  instagram text, youtube text, facebook text, whatsapp text, website text,
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;
-- Cobrança futura (ainda desligada): quem entrar até founder_deadline é "Profissional fundador" e ganha
-- founder_free_months de uso grátis a partir de billing_starts_at. Avisar com 30 dias de antecedência (Termos, item 11).
alter table public.platform_settings add column if not exists founder_deadline date;
alter table public.platform_settings add column if not exists billing_starts_at date;
alter table public.platform_settings add column if not exists founder_free_months int not null default 12;
alter table public.members add column if not exists founder boolean not null default false;

-- Perfil: congregação (copiada do membro), endereço do comércio e mapa
alter table public.professionals add column if not exists congregation_id uuid references public.congregations(id) on delete set null;
alter table public.professionals add column if not exists show_congregation boolean not null default true;
alter table public.professionals add column if not exists address text;
alter table public.professionals add column if not exists maps_url text;
-- quando o profissional aceitou a declaração de responsabilidade dos Termos de Uso
alter table public.professionals add column if not exists terms_accepted_at timestamptz;
-- Endereço por CEP (o link do Google Maps é montado pelo app a partir do endereço)
alter table public.professionals add column if not exists cep text;
alter table public.professionals add column if not exists street text;
alter table public.professionals add column if not exists address_number text;
alter table public.professionals add column if not exists complement text;
-- Desconto para quem vem do Talentos do Pai (oferta do próprio profissional)
alter table public.professionals add column if not exists discount_pct int not null default 0;
alter table public.professionals drop constraint if exists professionals_discount_check;
alter table public.professionals add constraint professionals_discount_check check (discount_pct between 0 and 50);
-- Nota do robô de moderação (por que o perfil foi para revisão)
alter table public.professionals add column if not exists moderation_note text;
-- O perfil publicado aparece para todos os usuários aprovados (membros e convidados)
update public.professionals set visible_to_guests = true where not visible_to_guests;
alter table public.professionals alter column visible_to_guests set default true;
update public.professionals set show_congregation = false where show_congregation;
alter table public.professionals alter column show_congregation set default false;

-- Classificação em 3 níveis: category (área) › specialty (profissão) › services (especialidades e serviços, vários)
alter table public.professionals add column if not exists services text[] not null default '{}';
alter table public.professionals drop constraint if exists professionals_services_max;
alter table public.professionals add constraint professionals_services_max check (coalesce(array_length(services, 1), 0) <= 15);
-- Filtros da busca: profissional ou empresa, forma de atendimento, disponibilidade e localização
alter table public.professionals add column if not exists person_type text not null default 'pessoa';
alter table public.professionals drop constraint if exists professionals_person_type_check;
alter table public.professionals add constraint professionals_person_type_check check (person_type in ('pessoa', 'empresa'));
alter table public.professionals add column if not exists service_mode text not null default 'presencial';
alter table public.professionals drop constraint if exists professionals_service_mode_check;
alter table public.professionals add constraint professionals_service_mode_check check (service_mode in ('presencial', 'online', 'ambos'));
alter table public.professionals add column if not exists availability text[] not null default '{}';
alter table public.professionals add column if not exists state text;
alter table public.professionals add column if not exists neighborhood text;
-- Reputação: médias das avaliações (calculadas pelo banco; ninguém edita pelo app)
alter table public.professionals add column if not exists rating_avg numeric(3,2) not null default 0;
alter table public.professionals add column if not exists rating_service numeric(3,2) not null default 0;
alter table public.professionals add column if not exists rating_quality numeric(3,2) not null default 0;
alter table public.professionals add column if not exists rating_count int not null default 0;
-- perfis da versão anterior: atividades viram serviços; categoria antiga "servicos" virou "manutencao"
update public.professionals set services = activities where services = '{}' and activities <> '{}';
update public.professionals set category = 'manutencao' where category = 'servicos';

-- Convites: um membro indica uma pessoa de confiança; cada código vale para uma pessoa, por 30 dias
create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  church_id uuid not null references public.churches(id) on delete cascade,
  inviter_id uuid references public.members(user_id) on delete cascade,
  invitee_name text check (char_length(invitee_name) <= 80),
  used_by uuid references public.members(user_id) on delete set null,
  used_at timestamptz,
  revoked boolean not null default false,
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now()
);
create index if not exists invites_church_idx on public.invites (church_id);

-- Pedidos de remoção: um auxiliar pede; o administrador geral decide
create table if not exists public.removal_requests (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  member_id uuid not null references public.members(user_id) on delete cascade,
  requested_by uuid references public.members(user_id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  decided_by uuid references public.members(user_id) on delete set null,
  decision_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists removal_requests_church_idx on public.removal_requests (church_id, status);
-- remocao = auxiliar pede para tirar alguém; exclusao_conta = a própria pessoa pede para apagar a conta (prazo de 15 dias)
alter table public.removal_requests add column if not exists kind text not null default 'remocao';
alter table public.removal_requests drop constraint if exists removal_requests_kind_check;
alter table public.removal_requests add constraint removal_requests_kind_check check (kind in ('remocao', 'exclusao_conta'));
alter table public.removal_requests add column if not exists due_at timestamptz;

-- Histórico das ações dos administradores (só cresce: ninguém edita nem apaga pelo app)
create table if not exists public.admin_log (
  id bigserial primary key,
  church_id uuid references public.churches(id) on delete cascade,
  actor_id uuid,
  actor_name text,
  action text not null,
  target_name text,
  details text,
  created_at timestamptz not null default now()
);
create index if not exists admin_log_church_idx on public.admin_log (church_id, created_at desc);

-- Auxiliar só envia avisos se o administrador geral liberar
alter table public.members add column if not exists can_message boolean not null default false;

-- ---------- Funções auxiliares (usadas nas regras de acesso) ----------

create or replace function public.my_church() returns uuid
language sql stable security definer set search_path = public as $$
  select church_id from members where user_id = auth.uid()
$$;

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where user_id = auth.uid() and status = 'approved')
$$;

create or replace function public.my_kind() returns text
language sql stable security definer set search_path = public as $$
  select kind from members where user_id = auth.uid()
$$;

-- Segundo fator dos administradores (obrigatório): os poderes de administração só valem numa sessão
-- confirmada com o código do autenticador (aal2 do Supabase).
create or replace function public.mfa_ok() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_claims text := nullif(current_setting('request.jwt.claims', true), '');
begin
  -- obrigatório desde a versão 2026-12.3: sem o código do autenticador, nenhum poder de administração vale
  return v_claims is not null and (v_claims::json ->> 'aal') = 'aal2';
end $$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where user_id = auth.uid() and role = 'super_admin' and status = 'approved')
     and public.mfa_ok()
$$;

-- Administrador auxiliar aprovado (qualquer permissão)
create or replace function public.is_assistant() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where user_id = auth.uid() and role = 'assistant' and status = 'approved')
     and public.mfa_ok()
$$;

-- O administrador geral pode tudo; o auxiliar, só o que foi marcado
create or replace function public.has_perm(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_admin() or (public.is_assistant() and exists (
    select 1 from members where user_id = auth.uid() and case p
      when 'approve' then perm_approve when 'moderate' then perm_moderate when 'delete' then perm_delete
      when 'feedback' then perm_feedback when 'phone' then perm_phone when 'message' then can_message
      else false end))
$$;

-- Equipe da comunidade (geral ou auxiliar): vê os cadastros para administrar
create or replace function public.is_church_admin(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_admin() or (public.is_assistant() and exists (
    select 1 from members where user_id = auth.uid() and church_id = target))
$$;

-- Mantidas por compatibilidade: sem congregações, valem para a comunidade toda
create or replace function public.is_staff_for(p_church uuid, p_congregation uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_church_admin(p_church)
$$;

create or replace function public.is_staff_of_church(p_church uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_church_admin(p_church)
$$;

-- ---------- Robô de moderação de textos ----------
-- Palavrões e termos sexuais. "block" impede de salvar; "review" manda para revisão do administrador.
-- O administrador geral pode acrescentar palavras na tabela.
create table if not exists public.moderation_words (
  word text primary key check (char_length(word) between 2 and 40),
  level text not null default 'block' check (level in ('block', 'review'))
);
insert into public.moderation_words (word, level) values
  ('buceta','block'),('boceta','block'),('xoxota','block'),('xereca','block'),('xota','block'),('piroca','block'),
  ('caralho','block'),('porra','block'),('foder','block'),('fode','block'),('fodase','block'),('foda se','block'),
  ('puta','block'),('puto','block'),('putaria','block'),('vadia','block'),('vagabunda','block'),('piranha','block'),
  ('merda','block'),('bosta','block'),('cu','block'),('cuzao','block'),('arrombado','block'),('arrombada','block'),
  ('punheta','block'),('siririca','block'),('boquete','block'),('chupeta','review'),('broxa','review'),
  ('viado','block'),('veado','review'),('bicha','review'),('sapatao','block'),('traveco','block'),
  ('desgracado','block'),('otario','block'),('babaca','block'),('escroto','block'),('corno','block'),
  ('porno','block'),('pornografia','block'),('nudes','block'),('nude','block'),('pelada','review'),('pelado','review'),
  ('sexo','review'),('sexual','review'),('erotico','review'),('erotica','review'),('acompanhante','review'),
  ('pinto','review'),('pau','review'),('rola','review'),('pica','review'),('peitos','review'),('bunda','review'),
  ('safada','review'),('safado','review'),('tesao','review'),('gostosa','review'),('gostoso','review'),('putinha','block')
on conflict (word) do nothing;

-- Normaliza para comparar: minúsculas, sem acento, 0→o 1→i 3→e 4→a 5→s 7→t @→a $→s,
-- junta letras separadas por pontos ou espaços (p.i.n.t.o, p i n t o) e letras repetidas (piiinto)
create or replace function public.mod_normalize(t text) returns text
language sql immutable as $$
  select regexp_replace(
           regexp_replace(
             regexp_replace(
               translate(lower(coalesce(t, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ013457@$', 'aaaaaeeeeiiiiooooouuuucnoieastas'),
               '([a-z])[.\-_*]+(?=[a-z])', '\1', 'g'),
             '\m([a-z]) (?=[a-z]\M)', '\1', 'g'),
           '([a-z])\1+', '\1', 'g')
$$;

-- Resultado: null (ok), 'block', 'review', 'cpf', 'cartao' ou 'banco'
create or replace function public.moderation_check(p text) returns text
language plpgsql stable security definer set search_path = public as $$
declare v text; r record;
begin
  if p is null or btrim(p) = '' then return null; end if;
  -- dados pessoais que não devem ficar expostos (LGPD)
  if p ~ '\d{3}\.\d{3}\.\d{3}-\d{2}' or p ~* 'cpf[^0-9a-z]{0,5}[0-9]' then return 'cpf'; end if;
  if p ~ '\d{4}[ .-]?\d{4}[ .-]?\d{4}[ .-]?\d{4}' then return 'cartao'; end if;
  if p ~* 'ag[eê]ncia[^0-9]{0,6}[0-9]' and p ~* 'conta[^0-9]{0,12}[0-9]' then return 'banco'; end if;
  v := ' ' || btrim(regexp_replace(public.mod_normalize(p), '[^a-z]+', ' ', 'g')) || ' ';
  for r in select word, level from moderation_words order by level loop   -- 'block' vem antes de 'review'
    if position(' ' || public.mod_normalize(r.word) || ' ' in v) > 0 then return r.level; end if;
  end loop;
  return null;
end $$;

-- Impede de salvar (com uma mensagem clara) ou devolve true quando o texto precisa de revisão
create or replace function public.moderate_text(p text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v text := public.moderation_check(p);
begin
  case v
    when 'block' then raise exception 'Revise o texto: há palavras não permitidas no Talentos do Pai.';
    when 'cpf' then raise exception 'Por segurança, não publique número de CPF.';
    when 'cartao' then raise exception 'Por segurança, não publique número de cartão.';
    when 'banco' then raise exception 'Por segurança, não publique dados de conta bancária.';
    when 'review' then return true;
    else return false;
  end case;
end $$;

-- Entrar numa igreja pelo código (sem expor a lista de igrejas)
drop function if exists public.join_church(text, text);
create or replace function public.join_church(p_code text, p_full_name text, p_congregation uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_church uuid;
  v_cong uuid;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  select id into v_church from churches where upper(code) = upper(trim(p_code));
  if v_church is null then raise exception 'Código de igreja não encontrado'; end if;
  select id into v_cong from congregations where id = p_congregation and church_id = v_church;

  insert into members (user_id, church_id, full_name, phone, congregation_id)
  values (auth.uid(), v_church, trim(p_full_name), (select phone from auth.users where id = auth.uid()), v_cong)
  on conflict (user_id) do update
    set church_id = excluded.church_id, full_name = excluded.full_name, status = 'pending',
        congregation_id = excluded.congregation_id
    where members.status in ('pending', 'rejected');
  return v_church;
end $$;

-- Entrar no Talentos do Pai só com o nome (sem código): fica aguardando a aprovação do administrador
create or replace function public.join_platform(p_full_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_church uuid;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 2 then raise exception 'Digite o seu nome'; end if;
  if public.moderation_check(p_full_name) is not null then raise exception 'Revise o nome: há palavras não permitidas.'; end if;
  select id into v_church from churches order by is_default desc, created_at limit 1;
  if v_church is null then raise exception 'A plataforma ainda não foi configurada'; end if;
  insert into members (user_id, church_id, full_name, phone, founder)
  values (auth.uid(), v_church, trim(p_full_name), (select phone from auth.users where id = auth.uid()),
          coalesce(current_date <= (select founder_deadline from platform_settings where id = 1), true))
  on conflict (user_id) do update
    set full_name = excluded.full_name, status = 'pending'
    where members.status in ('pending', 'rejected');
  return v_church;
end $$;

-- Aceite dos Termos de Uso e da Política de Privacidade (com a versão aceita)
create or replace function public.accept_terms(p_version text) returns void
language sql security definer set search_path = public as $$
  update members set terms_version = left(p_version, 20), terms_accepted_at = now() where user_id = auth.uid()
$$;

-- Auxiliar aceita o termo de confidencialidade no primeiro acesso à Administração
create or replace function public.accept_confidentiality() returns void
language sql security definer set search_path = public as $$
  update members set confidentiality_accepted_at = now() where user_id = auth.uid() and role in ('assistant', 'super_admin')
$$;

-- Celular de um usuário: completo para quem tem permissão; mascarado (•••• 4321) para o restante da equipe
create or replace function public.member_phone(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when m.user_id = auth.uid() or public.has_perm('phone') then m.phone
    when public.is_church_admin(m.church_id) then '•••• ' || right(coalesce(m.phone, ''), 4)
    else null end
  from members m where m.user_id = p_user
$$;

-- Antes de entrar: lista as congregações da igreja do código digitado (só nome)
create or replace function public.congregations_for_code(p_code text) returns table (id uuid, name text, is_main boolean)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.is_main from congregations g join churches c on c.id = g.church_id
  where upper(c.code) = upper(trim(p_code)) order by g.is_main desc, g.name
$$;

-- Membro troca a própria congregação (o perfil acompanha)
create or replace function public.set_my_congregation(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_id is not null and not exists (select 1 from congregations where id = p_id and church_id = public.my_church()) then
    raise exception 'Congregação não encontrada';
  end if;
  perform set_config('app.troca_congregacao', '1', true);
  update members set congregation_id = p_id where user_id = auth.uid();
  perform set_config('app.troca_congregacao', '', true);
  update professionals set congregation_id = p_id where user_id = auth.uid();
end $$;

-- Membro aprovado cria um convite; o código é gerado aqui (8 letras/números sem ambíguos)
create or replace function public.create_invite(p_name text default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_church uuid := public.my_church();
  v_active int;
begin
  if not public.is_approved() or public.my_kind() <> 'member' then
    raise exception 'Só membros aprovados podem convidar';
  end if;
  select count(*) into v_active from invites
   where inviter_id = auth.uid() and used_by is null and not revoked and expires_at > now();
  if v_active >= 10 then raise exception 'Limite de 10 convites em aberto'; end if;
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
               from generate_series(1, 8));
    exit when not exists (select 1 from invites where code = v_code);
  end loop;
  insert into invites (code, church_id, inviter_id, invitee_name)
  values (v_code, v_church, auth.uid(), nullif(trim(p_name), ''));
  return v_code;
end $$;

-- Quem convidou (ou o admin) cancela um convite ainda não usado
create or replace function public.revoke_invite(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update invites set revoked = true
   where id = p_id and used_by is null
     and (inviter_id = auth.uid() or public.is_church_admin(church_id));
end $$;

-- Pessoa convidada entra com o código; fica aguardando o administrador
create or replace function public.join_by_invite(p_code text, p_full_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_inv invites%rowtype;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  select * into v_inv from invites
   where code = upper(replace(trim(p_code), '-', '')) for update;
  if v_inv.id is null or v_inv.revoked or v_inv.expires_at < now() then
    raise exception 'Convite inválido ou vencido';
  end if;
  if v_inv.used_by is not null and v_inv.used_by <> auth.uid() then
    raise exception 'Este convite já foi usado';
  end if;
  if public.moderation_check(p_full_name) is not null then raise exception 'Revise o nome: há palavras não permitidas.'; end if;
  -- o convidado fica na congregação de quem convidou (o pastor de lá aprova a entrada)
  insert into members (user_id, church_id, full_name, phone, kind, invited_by, congregation_id)
  values (auth.uid(), v_inv.church_id, trim(p_full_name), (select phone from auth.users where id = auth.uid()), 'guest', v_inv.inviter_id,
          (select congregation_id from members where user_id = v_inv.inviter_id))
  on conflict (user_id) do update
    set church_id = excluded.church_id, full_name = excluded.full_name, status = 'pending',
        kind = 'guest', invited_by = excluded.invited_by, congregation_id = excluded.congregation_id
    where members.status in ('pending', 'rejected');
  update invites set used_by = auth.uid(), used_at = now() where id = v_inv.id;
  return v_inv.church_id;
end $$;

-- Dados da própria igreja para a tela inicial (nome, boas-vindas e quem convidou)
create or replace function public.my_church_info() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', c.name,
    'welcome_message', c.welcome_message,
    'inviter_name', (select i.full_name from members i where i.user_id = m.invited_by),
    'congregation_id', m.congregation_id,
    'congregation_name', (select g.name from congregations g where g.id = m.congregation_id)
  )
  from members m join churches c on c.id = m.church_id
  where m.user_id = auth.uid()
$$;

-- Administrador da igreja muda a mensagem de boas-vindas aos convidados
drop function if exists public.set_welcome_message(text);
create or replace function public.set_welcome_message(p_message text, p_church uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_church uuid := coalesce(p_church, public.my_church());
begin
  if not public.is_church_admin(v_church) then raise exception 'Sem permissão'; end if;
  update churches set welcome_message = nullif(trim(p_message), '') where id = v_church;
end $$;

-- Registra uma ação no histórico (usada pelos gatilhos e funções abaixo)
create or replace function public.log_admin(p_church uuid, p_action text, p_target text, p_details text default null) returns void
language sql security definer set search_path = public as $$
  insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
  values (p_church, auth.uid(), (select full_name from members where user_id = auth.uid()), p_action, p_target, p_details)
$$;

-- Auxiliar pede a remoção de alguém; quem decide é o administrador geral (ou o auxiliar com permissão de excluir)
create or replace function public.request_removal(p_member uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_target members%rowtype;
  v_id uuid;
begin
  select * into v_target from members where user_id = p_member;
  if v_target.user_id is null or not public.is_staff_for(v_target.church_id, v_target.congregation_id) then raise exception 'Sem permissão'; end if;
  if v_target.user_id = auth.uid() then raise exception 'Você não pode pedir a própria remoção por aqui'; end if;
  if v_target.role = 'super_admin' then raise exception 'Não é possível pedir a remoção do administrador geral'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Explique o motivo do pedido'; end if;
  if exists (select 1 from removal_requests where member_id = p_member and status = 'pending') then
    raise exception 'Já existe um pedido em análise para esta pessoa';
  end if;
  insert into removal_requests (church_id, member_id, requested_by, reason, kind)
  values (v_target.church_id, p_member, auth.uid(), trim(p_reason), 'remocao') returning id into v_id;
  perform public.log_admin(v_target.church_id, 'pediu a remoção de', v_target.full_name, trim(p_reason));
  return v_id;
end $$;

-- A própria pessoa pede para excluir a conta (Apple e LGPD). O administrador tem 15 dias para atender.
create or replace function public.request_account_deletion(p_reason text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me members%rowtype; v_id uuid;
begin
  select * into me from members where user_id = auth.uid();
  if me.user_id is null then raise exception 'não autenticado'; end if;
  select id into v_id from removal_requests where member_id = auth.uid() and kind = 'exclusao_conta' and status = 'pending';
  if v_id is not null then return v_id; end if;
  insert into removal_requests (church_id, member_id, requested_by, reason, kind, due_at)
  values (me.church_id, auth.uid(), auth.uid(), coalesce(nullif(trim(p_reason), ''), 'A pessoa pediu para excluir a própria conta.'),
          'exclusao_conta', now() + interval '15 days')
  returning id into v_id;
  perform public.log_admin(me.church_id, 'pediu a exclusão da própria conta', me.full_name);
  return v_id;
end $$;

-- Quem decide um pedido de remoção ou de exclusão: o administrador geral, ou o auxiliar com permissão de excluir
-- (o auxiliar nunca decide sobre um administrador)
create or replace function public.can_decide_removal(p_member uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_admin() or (public.has_perm('delete') and exists (
    select 1 from members where user_id = p_member and role = 'member' and public.is_church_admin(church_id)))
$$;

-- Decidir: aprovar um pedido de remoção suspende a pessoa; aprovar um pedido de exclusão apaga a conta e todos os dados
create or replace function public.decide_removal(p_id uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_req removal_requests%rowtype; v_name text;
begin
  select * into v_req from removal_requests where id = p_id and status = 'pending' for update;
  if v_req.id is null then raise exception 'Pedido não encontrado ou já decidido'; end if;
  if auth.uid() is not null and not public.can_decide_removal(v_req.member_id) then  -- SQL Editor também pode
    raise exception 'Somente o administrador geral (ou um auxiliar com permissão de excluir) decide este pedido';
  end if;
  v_name := (select full_name from members where user_id = v_req.member_id);
  update removal_requests
     set status = case when p_approve then 'approved' else 'denied' end,
         decided_by = auth.uid(), decided_at = now(), decision_note = nullif(trim(p_note), '')
   where id = p_id;
  perform public.log_admin(v_req.church_id,
    case when v_req.kind = 'exclusao_conta' then case when p_approve then 'excluiu a conta (a pedido) de' else 'negou a exclusão da conta de' end
         else case when p_approve then 'aprovou a remoção de' else 'negou a remoção de' end end,
    v_name, nullif(trim(p_note), ''));
  if p_approve then
    if v_req.kind = 'exclusao_conta' then
      delete from auth.users where id = v_req.member_id;   -- apaga tudo em cascata (cadastro, perfil, avaliações…)
    else
      update members set status = 'suspended' where user_id = v_req.member_id;
    end if;
  end if;
end $$;

-- Nome da própria igreja (o membro não lê a tabela churches inteira)
create or replace function public.my_church_name() returns text
language sql stable security definer set search_path = public as $$
  select c.name from churches c join members m on m.church_id = c.id where m.user_id = auth.uid()
$$;

-- Excluir a própria conta (exigência da Apple). Apaga tudo em cascata.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  if exists (select 1 from members where user_id = auth.uid()) and not public.is_super_admin() then
    raise exception 'Peça a exclusão da conta: o administrador atende em até 15 dias';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- Gatilhos de proteção ----------

-- Quem pode mudar o quê no cadastro das pessoas
create or replace function public.guard_member_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare me members%rowtype;
begin
  if coalesce(current_setting('app.sistema', true), '') = '1' then return new; end if;  -- ação automática já registrada
  if auth.uid() is null then return new; end if;  -- SQL Editor / service role
  if public.is_super_admin() then return new; end if;  -- administrador geral: tudo
  select * into me from members where user_id = auth.uid();

  if old.user_id <> auth.uid() and public.is_assistant() and me.church_id = old.church_id then
    -- auxiliar nunca mexe em administradores
    if old.role in ('super_admin', 'assistant') then
      raise exception 'Somente o administrador geral altera o cadastro de administradores';
    end if;
    -- papel, permissões, nome e celular só o administrador geral muda
    new.role := old.role; new.church_id := old.church_id; new.invited_by := old.invited_by;
    new.full_name := old.full_name; new.phone := old.phone; new.can_message := old.can_message;
    new.congregation_id := old.congregation_id;
    new.perm_approve := old.perm_approve; new.perm_moderate := old.perm_moderate; new.perm_delete := old.perm_delete;
    new.perm_feedback := old.perm_feedback; new.perm_phone := old.perm_phone;
    new.terms_version := old.terms_version; new.terms_accepted_at := old.terms_accepted_at;
    new.confidentiality_accepted_at := old.confidentiality_accepted_at; new.founder := old.founder;
    if new.kind <> old.kind and not (old.kind = 'guest' and new.kind = 'member' and public.has_perm('approve')) then
      new.kind := old.kind;
    end if;
    if new.status <> old.status then
      if (old.status = 'pending' and new.status in ('approved', 'rejected')) or (old.status = 'rejected' and new.status = 'approved') then
        if not public.has_perm('approve') then raise exception 'Você não tem permissão para aprovar entradas.'; end if;
      elsif new.status = 'suspended' or (old.status = 'suspended' and new.status = 'approved') then
        if not public.has_perm('delete') then
          raise exception 'Somente o administrador geral suspende ou exclui. Faça um pedido de remoção.';
        end if;
      else
        raise exception 'Mudança de situação não permitida.';
      end if;
    end if;
    return new;
  end if;

  -- A própria pessoa (ou quem não tem papel sobre ela): só nome e telefone
  if old.user_id = auth.uid() and new.full_name is distinct from old.full_name
     and public.moderation_check(new.full_name) is not null then
    raise exception 'Revise o nome: há palavras não permitidas.';
  end if;
  new.status := old.status;
  new.role := old.role;
  new.church_id := old.church_id;
  new.kind := old.kind;            -- convidado não vira membro sozinho
  new.invited_by := old.invited_by;
  new.can_message := old.can_message;
  new.perm_approve := old.perm_approve; new.perm_moderate := old.perm_moderate; new.perm_delete := old.perm_delete;
  new.perm_feedback := old.perm_feedback; new.perm_phone := old.perm_phone;
  new.terms_version := old.terms_version; new.terms_accepted_at := old.terms_accepted_at;          -- só pela função accept_terms
  new.confidentiality_accepted_at := old.confidentiality_accepted_at;
  new.founder := old.founder;
  if coalesce(current_setting('app.troca_congregacao', true), '') <> '1' then
    new.congregation_id := old.congregation_id;  -- troca só pela função set_my_congregation
  end if;
  return new;
end $$;

drop trigger if exists guard_member_update on public.members;
create trigger guard_member_update before update on public.members
for each row execute function public.guard_member_update();

-- Histórico: mudanças feitas por administradores em cadastros de outras pessoas
create or replace function public.log_member_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or auth.uid() = new.user_id then return null; end if;
  if new.status is distinct from old.status then
    perform public.log_admin(new.church_id,
      case
        when old.status = 'pending' and new.status = 'approved' then 'aprovou a entrada de'
        when old.status = 'pending' and new.status = 'rejected' then 'recusou a entrada de'
        when new.status = 'suspended' then 'suspendeu'
        when new.status = 'approved' then 'reativou'
        else 'alterou a situação de'
      end, new.full_name);
  end if;
  if new.role is distinct from old.role then
    perform public.log_admin(new.church_id,
      case new.role when 'member' then 'removeu da administração' when 'assistant' then 'nomeou administrador auxiliar'
                    when 'super_admin' then 'nomeou administrador geral' else 'alterou o papel de' end, new.full_name);
  end if;
  if (new.perm_approve, new.perm_moderate, new.perm_delete, new.perm_feedback, new.perm_phone)
     is distinct from (old.perm_approve, old.perm_moderate, old.perm_delete, old.perm_feedback, old.perm_phone) then
    perform public.log_admin(new.church_id, 'alterou as permissões de', new.full_name,
      concat_ws(', ', case when new.perm_approve then 'aprovar' end, case when new.perm_moderate then 'moderar' end,
                case when new.perm_delete then 'excluir' end, case when new.perm_feedback then 'responder mensagens' end,
                case when new.perm_phone then 'ver celulares' end));
  end if;
  if new.kind is distinct from old.kind then
    perform public.log_admin(new.church_id, 'tornou membro o convidado', new.full_name);
  end if;
  if new.can_message is distinct from old.can_message then
    perform public.log_admin(new.church_id, case when new.can_message then 'liberou avisos para' else 'bloqueou os avisos de' end, new.full_name);
  end if;
  return null;
end $$;

drop trigger if exists log_member_change on public.members;
create trigger log_member_change after update on public.members
for each row execute function public.log_member_change();

create or replace function public.log_professional_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or auth.uid() = new.user_id or new.status is not distinct from old.status then return null; end if;
  perform public.log_admin(new.church_id,
    case new.status when 'published' then 'publicou o perfil de' when 'rejected' then 'recusou o perfil de'
                    when 'hidden' then 'ocultou o perfil de' else 'alterou o perfil de' end,
    new.display_name, new.reject_reason);
  return null;
end $$;

drop trigger if exists log_professional_change on public.professionals;
create trigger log_professional_change after update on public.professionals
for each row execute function public.log_professional_change();

-- Perfil editado pelo dono volta para análise; só admin publica
create or replace function public.guard_professional_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- recálculo das estrelas (feito pelo banco quando alguém avalia): não mexe em mais nada
  if coalesce(current_setting('app.recalculo_avaliacao', true), '') = '1' then return new; end if;
  if tg_op = 'UPDATE' then
    new.rating_avg := old.rating_avg; new.rating_service := old.rating_service;
    new.rating_quality := old.rating_quality; new.rating_count := old.rating_count;
  else
    new.rating_avg := 0; new.rating_service := 0; new.rating_quality := 0; new.rating_count := 0;
  end if;
  new.updated_at := now();
  -- regra de publicidade da categoria (ex.: advocacia sem selo de desconto)
  if coalesce(new.discount_pct, 0) > 0 and to_regclass('public.ad_rules') is not null
     and coalesce((select allow_discount from ad_rules where category = new.category), true) = false then
    new.discount_pct := 0;
  end if;
  -- ação automática do banco (ex.: ocultação preventiva por denúncia grave), já registrada no histórico
  if coalesce(current_setting('app.sistema', true), '') = '1' then return new; end if;
  if auth.uid() is null then return new; end if;  -- SQL Editor / service role
  if tg_op = 'INSERT' then
    new.church_id := public.my_church();
    new.user_id := auth.uid();
  end if;
  if new.user_id = auth.uid() then
    new.congregation_id := (select congregation_id from members where user_id = auth.uid());
    -- robô de moderação: palavras proibidas e dados pessoais impedem de salvar; termos duvidosos vão para revisão
    if public.moderate_text(concat_ws(' ', new.display_name, new.profession, new.specialty, new.description,
         array_to_string(new.services, ' '), array_to_string(new.activities, ' '), new.address, new.street,
         new.complement, new.neighborhood, new.city, new.registration, new.instagram, new.website)) then
      new.moderation_note := 'O robô encontrou termos para revisar.';
      if new.status = 'published' or new.status = 'pending' then new.status := 'pending'; end if;
    elsif tg_op = 'INSERT' or new.description is distinct from old.description or new.display_name is distinct from old.display_name
          or new.profession is distinct from old.profession or new.services is distinct from old.services then
      new.moderation_note := null;
    end if;
  end if;
  if (public.has_perm('approve') or public.has_perm('moderate')) and public.is_church_admin(coalesce(new.church_id, old.church_id)) then
    if tg_op = 'UPDATE' and new.status is distinct from old.status and new.status = 'hidden' and not public.has_perm('moderate') then
      raise exception 'Você não tem permissão para ocultar perfis.';
    end if;
    return new;   -- equipe com permissão publica, recusa ou oculta
  end if;
  if new.user_id <> auth.uid() then raise exception 'Você não tem permissão para alterar este perfil.'; end if;
  if new.status not in ('draft', 'pending') then new.status := 'pending'; end if;
  -- liberação automática pelo robô (versão 2026-12.3): passou nas verificações, publica na hora.
  -- Fica para um administrador: texto marcado pelo robô, perfil que estava oculto e quem ainda não foi liberado.
  if new.status = 'pending' and new.moderation_note is null
     and coalesce((select auto_approve from platform_settings where id = 1), true)
     and (tg_op = 'INSERT' or old.status <> 'hidden')
     and exists (select 1 from members where user_id = auth.uid() and status = 'approved') then
    new.status := 'published';
  end if;
  if tg_op = 'UPDATE' then new.church_id := old.church_id; end if;
  new.reject_reason := null;
  return new;
end $$;

drop trigger if exists guard_professional_write on public.professionals;
create trigger guard_professional_write before insert or update on public.professionals
for each row execute function public.guard_professional_write();

-- ---------- Regras de acesso (RLS) ----------

alter table public.churches enable row level security;
alter table public.members enable row level security;
alter table public.professionals enable row level security;
alter table public.favorites enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.invites enable row level security;
alter table public.congregations enable row level security;
alter table public.removal_requests enable row level security;
alter table public.admin_log enable row level security;

-- churches
drop policy if exists churches_select on public.churches;
create policy churches_select on public.churches for select to authenticated
  using (public.is_church_admin(id));
drop policy if exists churches_write on public.churches;
create policy churches_write on public.churches for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- members
drop policy if exists members_select on public.members;
create policy members_select on public.members for select to authenticated
  using (user_id = auth.uid() or public.is_staff_for(church_id, congregation_id));
drop policy if exists members_update on public.members;
create policy members_update on public.members for update to authenticated
  using (user_id = auth.uid() or public.is_staff_for(church_id, congregation_id))
  with check (user_id = auth.uid() or public.is_staff_for(church_id, congregation_id));
drop policy if exists members_delete on public.members;
-- excluir cadastro: o administrador geral, ou o auxiliar com permissão de excluir (só usuários comuns)
create policy members_delete on public.members for delete to authenticated
  using (public.is_super_admin() or (public.has_perm('delete') and role = 'member' and public.is_church_admin(church_id)));

-- professionals
drop policy if exists professionals_select on public.professionals;
create policy professionals_select on public.professionals for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_staff_for(church_id, congregation_id)
    or (status = 'published' and public.is_approved() and church_id = public.my_church())
  );
drop policy if exists professionals_insert on public.professionals;
create policy professionals_insert on public.professionals for insert to authenticated
  with check (user_id = auth.uid() and public.is_approved() and public.my_kind() = 'member');
drop policy if exists professionals_update on public.professionals;
create policy professionals_update on public.professionals for update to authenticated
  using (user_id = auth.uid() or public.is_staff_for(church_id, congregation_id))
  with check (user_id = auth.uid() or public.is_staff_for(church_id, congregation_id));
drop policy if exists professionals_delete on public.professionals;
-- ninguém apaga dados além do administrador geral ou do auxiliar com permissão de excluir (o membro pede a exclusão)
create policy professionals_delete on public.professionals for delete to authenticated
  using (public.is_super_admin() or (public.has_perm('delete') and public.is_church_admin(church_id)));

-- favorites / blocks: cada um mexe só nos seus
drop policy if exists favorites_own on public.favorites;
create policy favorites_own on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists blocks_own on public.blocks;
create policy blocks_own on public.blocks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- reports: membro denuncia; admin da igreja do perfil vê e resolve
-- (versão 2026-12.3) denúncia entra só por submit_report/public_report (protocolo, gravidade, evidência)
-- e é decidida só por decide_report (histórico); quem denunciou vê as próprias
drop policy if exists reports_insert on public.reports;
drop policy if exists reports_admin_update on public.reports;
drop policy if exists reports_admin on public.reports;
create policy reports_admin on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.has_perm('moderate'));

-- congregations: todos os aprovados da igreja (membros e convidados) veem; só o admin edita
drop policy if exists congregations_select on public.congregations;
create policy congregations_select on public.congregations for select to authenticated
  using ((public.is_approved() and church_id = public.my_church()) or public.is_church_admin(church_id));
drop policy if exists congregations_write on public.congregations;
drop policy if exists congregations_insert on public.congregations;
create policy congregations_insert on public.congregations for insert to authenticated
  with check (public.is_church_admin(church_id));
drop policy if exists congregations_update on public.congregations;
create policy congregations_update on public.congregations for update to authenticated
  using (public.is_staff_for(church_id, id)) with check (public.is_staff_for(church_id, id));
drop policy if exists congregations_delete on public.congregations;
create policy congregations_delete on public.congregations for delete to authenticated
  using (public.is_super_admin());

-- pedidos de remoção: a equipe vê; histórico (auditoria): só o administrador geral.
-- Escrita só pelas funções request_removal / decide_removal / log_admin.
drop policy if exists removal_requests_select on public.removal_requests;
create policy removal_requests_select on public.removal_requests for select to authenticated
  using (public.is_church_admin(church_id) or requested_by = auth.uid() or member_id = auth.uid());
drop policy if exists admin_log_select on public.admin_log;
create policy admin_log_select on public.admin_log for select to authenticated
  using (public.is_super_admin());

-- invites: quem convidou vê os seus; admin vê os da igreja; criar só pela função create_invite
drop policy if exists invites_select on public.invites;
create policy invites_select on public.invites for select to authenticated
  using (inviter_id = auth.uid() or public.is_church_admin(church_id));
drop policy if exists invites_update on public.invites;
create policy invites_update on public.invites for update to authenticated
  using (public.is_church_admin(church_id)) with check (public.is_church_admin(church_id));

-- ---------- Avisos (mensagens para todos ou para um grupo) ----------
-- Administrador geral: envia para todas as igrejas ou uma só, e para qualquer grupo.
-- Pastor liberado (can_message): envia só para a própria igreja.

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  church_id uuid references public.churches(id) on delete cascade,              -- vazio = todas as igrejas
  congregation_id uuid references public.congregations(id) on delete set null,  -- vazio = todas as congregações
  audience text not null default 'all',   -- 'all' ou grupos separados por vírgula: admins, members, guests, professionals
  category text,                                                                 -- só para audience = professionals
  sender_id uuid references public.members(user_id) on delete set null,
  sender_name text,
  title text not null check (char_length(title) between 2 and 80),
  body text not null check (char_length(body) between 2 and 1000),
  recipients int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists announcements_church_idx on public.announcements (church_id, created_at desc);
alter table public.announcements drop constraint if exists announcements_audience_check;
alter table public.announcements add constraint announcements_audience_check
  check (audience = 'all' or string_to_array(audience, ',') <@ array['admins', 'members', 'guests', 'professionals']);

create table if not exists public.announcement_reads (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references public.members(user_id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

-- Endereço de notificação de cada aparelho (Expo push token)
create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references public.members(user_id) on delete cascade,
  platform text,
  updated_at timestamptz not null default now()
);

-- A pessoa faz parte do grupo escolhido?
create or replace function public.audience_match(p_user uuid, p_church uuid, p_congregation uuid, p_audience text, p_category text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from members m
    where m.user_id = p_user and m.status = 'approved'
      and (p_church is null or m.church_id = p_church)
      and (p_congregation is null or m.congregation_id = p_congregation)
      and (p_audience = 'all'
           or ('admins' = any(string_to_array(p_audience, ',')) and m.role in ('assistant', 'super_admin'))
           or ('members' = any(string_to_array(p_audience, ',')) and m.kind = 'member')
           or ('guests' = any(string_to_array(p_audience, ',')) and m.kind = 'guest')
           or ('professionals' = any(string_to_array(p_audience, ',')) and exists (
                 select 1 from professionals p
                 where p.user_id = m.user_id and p.status = 'published'
                   and (p_category is null or p.category = p_category))))
  )
$$;

-- Lista de quem recebe (usada pela contagem e pela função que manda as notificações)
create or replace function public.announcement_recipients(p_church uuid, p_congregation uuid, p_audience text, p_category text)
returns setof uuid
language sql stable security definer set search_path = public as $$
  select m.user_id from members m
  where public.audience_match(m.user_id, p_church, p_congregation, p_audience, p_category)
$$;
revoke execute on function public.announcement_recipients(uuid, uuid, text, text) from public, anon, authenticated;

-- Confere a permissão e devolve a comunidade efetiva do aviso
create or replace function public.announcement_scope(p_church uuid, p_congregation uuid, p_audience text)
returns uuid
language plpgsql stable security definer set search_path = public as $$
declare
  me members%rowtype;
begin
  if p_audience is null or not (p_audience = 'all'
     or string_to_array(p_audience, ',') <@ array['admins', 'members', 'guests', 'professionals']) then
    raise exception 'Grupo de destinatários inválido';
  end if;
  if public.is_super_admin() then return p_church; end if;
  select * into me from members where user_id = auth.uid();
  if me.user_id is null or not public.is_assistant() or not me.can_message then
    raise exception 'Você não tem permissão para enviar avisos. Peça ao administrador geral.';
  end if;
  if p_church is not null and p_church <> me.church_id then
    raise exception 'Você só pode enviar avisos para a sua comunidade';
  end if;
  return me.church_id;
end $$;

-- Quantas pessoas vão receber (mostrado antes de enviar)
create or replace function public.count_announcement_recipients(
  p_audience text default 'all', p_church uuid default null, p_congregation uuid default null, p_category text default null)
returns int
language plpgsql stable security definer set search_path = public as $$
declare v_church uuid := public.announcement_scope(p_church, p_congregation, p_audience);
begin
  return (select count(*) from public.announcement_recipients(v_church, p_congregation, p_audience,
            case when 'professionals' = any(string_to_array(p_audience, ',')) then nullif(p_category, '') end) r
          where r <> auth.uid());
end $$;

-- Enviar um aviso
create or replace function public.send_announcement(
  p_title text, p_body text, p_audience text default 'all',
  p_church uuid default null, p_congregation uuid default null, p_category text default null)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_church uuid := public.announcement_scope(p_church, p_congregation, p_audience);
  v_category text := case when 'professionals' = any(string_to_array(p_audience, ',')) then nullif(p_category, '') end;
  v_count int;
  v_id uuid;
begin
  if char_length(trim(coalesce(p_title, ''))) < 2 then raise exception 'Escreva o título do aviso'; end if;
  if char_length(trim(coalesce(p_body, ''))) < 2 then raise exception 'Escreva a mensagem'; end if;
  select count(*) into v_count from public.announcement_recipients(v_church, p_congregation, p_audience, v_category) r
   where r <> auth.uid();
  insert into announcements (church_id, congregation_id, audience, category, sender_id, sender_name, title, body, recipients)
  values (v_church, p_congregation, p_audience, v_category, auth.uid(),
          (select full_name from members where user_id = auth.uid()), trim(p_title), trim(p_body), v_count)
  returning id into v_id;
  perform public.log_admin(v_church, 'enviou o aviso', trim(p_title), v_count || ' destinatário(s)');
  return json_build_object('id', v_id, 'recipients', v_count);
end $$;

-- Marcar como lido
create or replace function public.mark_announcement_read(p_id uuid) returns void
language sql security definer set search_path = public as $$
  insert into announcement_reads (announcement_id, user_id)
  select a.id, auth.uid() from announcements a
  where a.id = p_id and public.audience_match(auth.uid(), a.church_id, a.congregation_id, a.audience, a.category)
  on conflict do nothing
$$;

-- Avisos não lidos (para o número no sino)
create or replace function public.unread_announcements() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from announcements a
  where public.audience_match(auth.uid(), a.church_id, a.congregation_id, a.audience, a.category)
    and coalesce(a.sender_id, '00000000-0000-0000-0000-000000000000'::uuid) <> auth.uid()
    and not exists (select 1 from announcement_reads r where r.announcement_id = a.id and r.user_id = auth.uid())
$$;

-- Guardar o endereço de notificação do aparelho
create or replace function public.save_push_token(p_token text, p_platform text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from members where user_id = auth.uid()) then return; end if;
  if char_length(coalesce(p_token, '')) < 10 then raise exception 'Token inválido'; end if;
  insert into push_tokens (token, user_id, platform) values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;

alter table public.announcements enable row level security;
alter table public.announcement_reads enable row level security;
alter table public.push_tokens enable row level security;

-- Cada um vê os avisos do seu grupo e os que enviou; o administrador geral vê todos.
-- Enviar só pela função send_announcement.
drop policy if exists announcements_select on public.announcements;
create policy announcements_select on public.announcements for select to authenticated
  using (sender_id = auth.uid() or public.is_super_admin()
         or public.audience_match(auth.uid(), church_id, congregation_id, audience, category));
drop policy if exists announcements_delete on public.announcements;
create policy announcements_delete on public.announcements for delete to authenticated
  using (sender_id = auth.uid() or public.is_super_admin());
drop policy if exists announcement_reads_own on public.announcement_reads;
create policy announcement_reads_own on public.announcement_reads for select to authenticated
  using (user_id = auth.uid());
drop policy if exists push_tokens_own on public.push_tokens;
create policy push_tokens_own on public.push_tokens for delete to authenticated
  using (user_id = auth.uid());

-- ---------- Avaliações (estrelas) ----------
-- Quem pode ver o perfil pode avaliar (membro ou convidado aprovado), uma vez por profissional, e pode mudar depois.
-- Duas notas de 1 a 5: atendimento e qualidade do serviço. A reputação é a média das duas.

create table if not exists public.reviews (
  professional_id uuid not null references public.professionals(id) on delete cascade,
  user_id uuid not null references public.members(user_id) on delete cascade,
  service smallint not null check (service between 1 and 5),
  quality smallint not null check (quality between 1 and 5),
  comment text check (char_length(comment) <= 300),
  hidden boolean not null default false,          -- administrador pode ocultar (ex.: ofensa)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (professional_id, user_id)
);

create or replace function public.can_see_professional(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from professionals p
    where p.id = p_id and p.status = 'published' and public.is_approved() and p.church_id = public.my_church()
  )
$$;

-- Recalcula as médias do profissional sempre que uma avaliação muda
create or replace function public.recalc_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_id uuid := coalesce(new.professional_id, old.professional_id);
begin
  perform set_config('app.recalculo_avaliacao', '1', true);
  update professionals p set
    rating_count = r.n,
    rating_service = coalesce(r.s, 0),
    rating_quality = coalesce(r.q, 0),
    rating_avg = coalesce((r.s + r.q) / 2, 0)
  from (select count(*)::int n, avg(service)::numeric(3,2) s, avg(quality)::numeric(3,2) q
        from reviews where professional_id = v_id and not hidden) r
  where p.id = v_id;
  perform set_config('app.recalculo_avaliacao', '', true);
  return null;
end $$;
drop trigger if exists recalc_rating on public.reviews;
create trigger recalc_rating after insert or update or delete on public.reviews
for each row execute function public.recalc_rating();

-- Quem avalia só mexe nas próprias notas; o administrador só oculta ou mostra
create or replace function public.guard_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.hidden := public.moderate_text(new.comment);   -- termo duvidoso: fica oculta até o administrador ver
    if exists (select 1 from professionals where id = new.professional_id and user_id = auth.uid()) then
      raise exception 'Você não pode avaliar o próprio perfil';
    end if;
    return new;
  end if;
  if old.user_id = auth.uid() then
    new.hidden := old.hidden or public.moderate_text(new.comment);   -- quem escreveu não reexibe uma avaliação ocultada
  else                          -- administrador: só a visibilidade
    new.service := old.service; new.quality := old.quality; new.comment := old.comment;
  end if;
  new.professional_id := old.professional_id; new.user_id := old.user_id;
  new.created_at := old.created_at; new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_review on public.reviews;
create trigger guard_review before insert or update on public.reviews
for each row execute function public.guard_review();

alter table public.reviews enable row level security;
drop policy if exists reviews_select on public.reviews;
create policy reviews_select on public.reviews for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_church_admin((select church_id from professionals p where p.id = professional_id))
    or (not hidden and public.can_see_professional(professional_id))
  );
drop policy if exists reviews_insert on public.reviews;
create policy reviews_insert on public.reviews for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_professional(professional_id));
drop policy if exists reviews_update on public.reviews;
create policy reviews_update on public.reviews for update to authenticated
  using (user_id = auth.uid() or (public.has_perm('moderate')
         and public.is_church_admin((select church_id from professionals p where p.id = professional_id))));
drop policy if exists reviews_delete on public.reviews;
create policy reviews_delete on public.reviews for delete to authenticated
  using (user_id = auth.uid() or public.is_super_admin());

-- Nome de quem avaliou (só o primeiro nome)
create or replace function public.review_authors(p_professional uuid)
returns table (user_id uuid, first_name text)
language sql stable security definer set search_path = public as $$
  select r.user_id, split_part(m.full_name, ' ', 1)
  from reviews r join members m on m.user_id = r.user_id
  where r.professional_id = p_professional
    and (public.can_see_professional(p_professional)
         or public.is_church_admin((select church_id from professionals where id = p_professional)))
$$;

-- ---------- Fale conosco ----------
-- O usuário manda uma mensagem (sugestão, dúvida, problema, elogio) para a equipe (church)
-- ou só para o administrador geral (platform). A equipe responde dentro do app.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  user_id uuid not null references public.members(user_id) on delete cascade,
  target text not null default 'church' check (target in ('church', 'platform')),
  kind text not null default 'duvida' check (kind in ('sugestao', 'duvida', 'problema', 'elogio', 'outro')),
  message text not null check (char_length(message) between 3 and 1000),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  reply text check (char_length(reply) <= 1000),
  replied_by uuid references public.members(user_id) on delete set null,
  replied_by_name text,
  replied_at timestamptz,
  reply_seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists feedback_church_idx on public.feedback (church_id, status, created_at desc);

create or replace function public.send_feedback(p_message text, p_kind text default 'duvida', p_target text default 'church')
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; me members%rowtype;
begin
  select * into me from members where user_id = auth.uid();
  if me.user_id is null or me.status <> 'approved' then raise exception 'Sem permissão'; end if;
  if char_length(trim(coalesce(p_message, ''))) < 3 then raise exception 'Escreva a sua mensagem'; end if;
  if (select count(*) from feedback where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Limite de 10 mensagens por dia';
  end if;
  insert into feedback (church_id, user_id, target, kind, message)
  values (me.church_id, auth.uid(), case when p_target = 'platform' then 'platform' else 'church' end,
          coalesce(nullif(p_kind, ''), 'duvida'), trim(p_message))
  returning id into v_id;
  return v_id;
end $$;

-- Quem pode responder: o administrador geral (todas) ou o auxiliar com permissão (mensagens para a equipe)
create or replace function public.can_answer_feedback(f feedback) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_admin()
      or (f.target = 'church' and public.has_perm('feedback') and public.is_church_admin(f.church_id))
$$;

create or replace function public.reply_feedback(p_id uuid, p_reply text, p_close boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare f feedback%rowtype;
begin
  select * into f from feedback where id = p_id for update;
  if f.id is null or not public.can_answer_feedback(f) then raise exception 'Sem permissão'; end if;
  if p_close and coalesce(trim(p_reply), '') = '' then
    update feedback set status = 'closed' where id = p_id;
    return;
  end if;
  if char_length(trim(coalesce(p_reply, ''))) < 2 then raise exception 'Escreva a resposta'; end if;
  update feedback set reply = trim(p_reply), status = case when p_close then 'closed' else 'answered' end,
         replied_by = auth.uid(), replied_by_name = (select full_name from members where user_id = auth.uid()),
         replied_at = now(), reply_seen = false
   where id = p_id;
  perform public.log_admin(f.church_id, 'respondeu a mensagem de', (select full_name from members where user_id = f.user_id));
end $$;

create or replace function public.mark_feedback_seen() returns void
language sql security definer set search_path = public as $$
  update feedback set reply_seen = true where user_id = auth.uid() and reply is not null and not reply_seen
$$;

alter table public.feedback enable row level security;
drop policy if exists feedback_select on public.feedback;
create policy feedback_select on public.feedback for select to authenticated
  using (user_id = auth.uid() or public.can_answer_feedback(feedback));
-- escrita só pelas funções send_feedback / reply_feedback / mark_feedback_seen

-- ---------- Mensagens prontas (convites e compartilhamento) ----------
-- O administrador geral edita o texto; o app usa o padrão quando não há texto salvo.
-- Marcadores: {nome_convidado} {meu_nome} {codigo} {link_convite} {link_app} {profissao} {nome} {link_video}

create table if not exists public.message_templates (
  key text primary key,
  body text not null check (char_length(body) between 10 and 1500),
  updated_by uuid references public.members(user_id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.message_templates drop constraint if exists message_templates_key_check;
alter table public.message_templates add constraint message_templates_key_check
  check (key in ('convite', 'convite_membro', 'compartilhar_perfil', 'boas_vindas'));
alter table public.message_templates enable row level security;
drop policy if exists message_templates_select on public.message_templates;
create policy message_templates_select on public.message_templates for select to authenticated using (public.is_approved());
drop policy if exists message_templates_write on public.message_templates;
create policy message_templates_write on public.message_templates for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Código da própria igreja (para o pastor convidar os membros)
create or replace function public.my_church_code() returns text
language sql stable security definer set search_path = public as $$
  select c.code from churches c join members m on m.church_id = c.id
  where m.user_id = auth.uid() and m.status = 'approved' and m.kind = 'member'
$$;

-- ---------- Planos de leitura da Bíblia ----------
create table if not exists public.reading_progress (
  user_id uuid not null references public.members(user_id) on delete cascade,
  plan_id text not null check (char_length(plan_id) <= 40),
  day int not null check (day between 1 and 366),
  done_at timestamptz not null default now(),
  primary key (user_id, plan_id, day)
);
alter table public.reading_progress enable row level security;
drop policy if exists reading_progress_own on public.reading_progress;
create policy reading_progress_own on public.reading_progress for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Semeie (contribuição voluntária para manter o app) ----------
-- Registro das contribuições feitas pela loja (compra dentro do app), quando ativadas. O Pix vai direto para a conta.
create table if not exists public.offerings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.members(user_id) on delete set null,
  church_id uuid references public.churches(id) on delete set null,
  product_id text not null check (char_length(product_id) <= 60),
  amount_cents int not null check (amount_cents between 100 and 1000000),
  purpose text check (char_length(purpose) <= 300),     -- o propósito / oração de quem oferta (opcional)
  monthly boolean not null default false,               -- quer ser lembrado todo mês
  platform text,
  transaction_id text unique,
  created_at timestamptz not null default now()
);
alter table public.offerings enable row level security;
drop policy if exists offerings_select on public.offerings;
create policy offerings_select on public.offerings for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());
-- registro só pela função (o usuário não escolhe o valor que vai para o relatório)
create or replace function public.record_offering(p_product text, p_purpose text default null, p_monthly boolean default false,
                                                  p_platform text default null, p_transaction text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_cents int;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  v_cents := case p_product when 'oferta_10' then 1000 when 'oferta_25' then 2500 when 'oferta_50' then 5000
                            when 'oferta_100' then 10000 else null end;
  if v_cents is null then raise exception 'Oferta inválida'; end if;
  insert into offerings (user_id, church_id, product_id, amount_cents, purpose, monthly, platform, transaction_id)
  values (auth.uid(), public.my_church(), p_product, v_cents, nullif(trim(p_purpose), ''), coalesce(p_monthly, false), p_platform, p_transaction)
  on conflict (transaction_id) do nothing
  returning id into v_id;
  return v_id;
end $$;

-- ---------- Robô de moderação de imagens ----------
-- Cada foto e banner novo entra como "pending". A função moderar-imagem (Google Cloud Vision) libera ou retém.
-- Sem o robô configurado, o administrador libera na fila. A imagem só aparece para os outros depois de liberada.
create table if not exists public.image_reviews (
  path text primary key,
  user_id uuid references public.members(user_id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reason text,
  labels jsonb,
  checked_by text,                       -- 'robo' ou o nome de quem decidiu
  checked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists image_reviews_status_idx on public.image_reviews (status, created_at desc);

create or replace function public.queue_profile_images() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into image_reviews (path, user_id)
  select x, new.user_id from unnest(array_remove(array_prepend(new.photo_path, new.banner_paths), null)) as x
  on conflict (path) do nothing;
  return null;
end $$;
drop trigger if exists queue_profile_images on public.professionals;
create trigger queue_profile_images after insert or update of photo_path, banner_paths on public.professionals
for each row execute function public.queue_profile_images();

-- Administrador (ou auxiliar que modera) libera ou recusa; recusada sai do perfil
create or replace function public.decide_image(p_path text, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r image_reviews%rowtype;
begin
  select * into r from image_reviews where path = p_path for update;
  if r.path is null then raise exception 'Imagem não encontrada'; end if;
  if not public.has_perm('moderate') or not public.is_church_admin((select church_id from members where user_id = r.user_id)) then
    raise exception 'Sem permissão';
  end if;
  update image_reviews set status = case when p_approve then 'approved' else 'rejected' end,
         reason = nullif(trim(p_reason), ''), checked_by = (select full_name from members where user_id = auth.uid()), checked_at = now()
   where path = p_path;
  if not p_approve then
    update professionals set photo_path = case when photo_path = p_path then null else photo_path end,
                             banner_paths = array_remove(banner_paths, p_path)
     where user_id = r.user_id;
  end if;
  perform public.log_admin((select church_id from members where user_id = r.user_id),
    case when p_approve then 'liberou uma imagem de' else 'recusou uma imagem de' end,
    (select full_name from members where user_id = r.user_id), nullif(trim(p_reason), ''));
end $$;

create or replace function public.image_approved(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from image_reviews where path = p_path and status = 'approved')
$$;

alter table public.image_reviews enable row level security;
drop policy if exists image_reviews_select on public.image_reviews;
create policy image_reviews_select on public.image_reviews for select to authenticated
  using (user_id = auth.uid() or public.is_church_admin(public.my_church()));
-- escrita só pelo gatilho, por decide_image e pela função do robô (service role)

-- ---------- Visitas e contatos dos perfis (estatística e alerta de segurança) ----------
-- Serve para o relatório do profissional ("seu perfil foi visto 34 vezes") e para avisar o administrador
-- quando alguém abre perfis demais em pouco tempo (tentativa de copiar a base). Guardado por 6 meses.
create table if not exists public.profile_events (
  id bigserial primary key,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  viewer_id uuid references public.members(user_id) on delete cascade,
  kind text not null default 'view' check (kind in ('view', 'contact')),
  created_at timestamptz not null default now()
);
create index if not exists profile_events_viewer_idx on public.profile_events (viewer_id, created_at desc);
create index if not exists profile_events_prof_idx on public.profile_events (professional_id, created_at desc);
alter table public.profile_events enable row level security;   -- ninguém lê direto; só pelas funções

create or replace function public.log_profile_event(p_professional uuid, p_kind text default 'view') returns void
language plpgsql security definer set search_path = public as $$
declare v_recent int; me members%rowtype;
begin
  select * into me from members where user_id = auth.uid();
  if me.user_id is null or me.status <> 'approved' or not public.can_see_professional(p_professional) then return; end if;
  perform public.log_access('perfil');
  insert into profile_events (professional_id, viewer_id, kind)
  values (p_professional, auth.uid(), case when p_kind = 'contact' then 'contact' else 'view' end);
  -- alerta: mais de 120 perfis diferentes em 1 hora
  select count(distinct professional_id) into v_recent from profile_events
   where viewer_id = auth.uid() and created_at > now() - interval '1 hour';
  if v_recent > 120 and not exists (
       select 1 from admin_log where action = 'alerta de segurança: acesso anormal de' and target_name = me.full_name
         and created_at > now() - interval '1 day') then
    insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
    values (me.church_id, null, 'Robô de segurança', 'alerta de segurança: acesso anormal de', me.full_name,
            v_recent || ' perfis abertos na última hora');
  end if;
  -- limpeza: registros com mais de 6 meses (Marco Civil, art. 15)
  if random() < 0.01 then delete from profile_events where created_at < now() - interval '6 months'; end if;
end $$;

-- Relatório do próprio profissional (só números, sem nomes)
create or replace function public.my_profile_stats() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'views_30d', count(*) filter (where e.kind = 'view'),
    'contacts_30d', count(*) filter (where e.kind = 'contact'),
    'people_30d', count(distinct e.viewer_id))
  from profile_events e join professionals p on p.id = e.professional_id
  where p.user_id = auth.uid() and e.created_at > now() - interval '30 days' and e.viewer_id <> auth.uid()
$$;

-- Uso do assistente virtual (limite diário por pessoa; gravado só pela função atendente)
create table if not exists public.assistant_usage (
  id bigserial primary key,
  user_id uuid references public.members(user_id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists assistant_usage_user_idx on public.assistant_usage (user_id, created_at desc);
alter table public.assistant_usage enable row level security;   -- nenhum acesso pelo app

-- ---------- Configurações e palavras do robô ----------
alter table public.platform_settings enable row level security;
drop policy if exists platform_settings_select on public.platform_settings;
create policy platform_settings_select on public.platform_settings for select to authenticated using (true);
drop policy if exists platform_settings_write on public.platform_settings;
create policy platform_settings_write on public.platform_settings for update to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
alter table public.moderation_words enable row level security;
drop policy if exists moderation_words_admin on public.moderation_words;
create policy moderation_words_admin on public.moderation_words for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- ---------- Celular protegido ----------
-- O app não lê a coluna phone direto: usa member_phone(), que mostra o número completo só para quem tem permissão.
-- =====================================================================================
-- VERSÃO 2026-12.3 — PRIORIDADES P0
-- 1) Registros de acesso (Marco Civil, art. 15)   2) Sinal de idade (ECA Digital)
-- 3) Denúncias com protocolo, gravidade, evidência e contestação (dever de cuidado, LGPD art. 20)
-- 4) Contatos dos profissionais só por função com limite (contra cópia da base)
-- =====================================================================================

-- ---------- 1) Registros de acesso à aplicação ----------
-- IP, data e hora de cada uso do app (não só do login), por 6 meses. Sem chave para members:
-- o registro continua guardado pelo prazo legal mesmo se a conta for excluída.
create table if not exists public.access_logs (
  id bigserial primary key,
  user_id uuid,
  ip inet,
  ip_raw text,
  user_agent text,
  session_id text,
  event text not null default 'uso',
  created_at timestamptz not null default now(),
  legal_hold boolean not null default false,   -- preservação por ordem judicial ou requisição legal
  hold_reason text
);
create index if not exists access_logs_user_idx on public.access_logs (user_id, created_at desc);
create index if not exists access_logs_created_idx on public.access_logs (created_at);
alter table public.access_logs enable row level security;   -- nenhuma regra: ninguém lê direto
revoke all on public.access_logs from anon, authenticated;

-- ninguém altera nem apaga, a não ser a limpeza automática e a preservação legal (funções abaixo)
create or replace function public.access_logs_guard() returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('app.registros_manutencao', true), '') = '1' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  raise exception 'Registros de acesso não podem ser alterados nem apagados';
end $$;
drop trigger if exists access_logs_guard on public.access_logs;
create trigger access_logs_guard before update or delete on public.access_logs
  for each row execute function public.access_logs_guard();

-- cabeçalho da requisição (o Supabase repassa os cabeçalhos HTTP ao banco)
create or replace function public.request_header(p_name text) returns text
language plpgsql stable as $$
declare h json;
begin
  begin h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then return null; end;
  return nullif(trim(h ->> lower(p_name)), '');
end $$;

create or replace function public.request_ip() returns text
language sql stable as $$
  select coalesce(public.request_header('cf-connecting-ip'),
                  nullif(trim(split_part(coalesce(public.request_header('x-forwarded-for'), ''), ',', 1)), ''),
                  public.request_header('x-real-ip'))
$$;

create or replace function public.purge_access_logs() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform set_config('app.registros_manutencao', '1', true);
  delete from access_logs where created_at < now() - interval '6 months' and not legal_hold;
  get diagnostics n = row_count;
  perform set_config('app.registros_manutencao', '', true);
  return n;
end $$;
revoke execute on function public.purge_access_logs() from public, anon, authenticated;

create or replace function public.log_access(p_event text default 'uso') returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ip text := public.request_ip();
  v_claims text := nullif(current_setting('request.jwt.claims', true), '');
  v_sess text;
  v_inet inet;
  v_last access_logs%rowtype;
begin
  if v_uid is null then return; end if;
  if v_claims is not null then
    begin v_sess := v_claims::json ->> 'session_id'; exception when others then v_sess := null; end;
  end if;
  begin v_inet := v_ip::inet; exception when others then v_inet := null; end;
  -- mesmo IP e mesma sessão em menos de 5 minutos: o uso já está registrado
  select * into v_last from access_logs where user_id = v_uid order by created_at desc limit 1;
  if v_last.id is not null and v_last.ip_raw is not distinct from left(v_ip, 100)
     and v_last.session_id is not distinct from v_sess and v_last.created_at > now() - interval '5 minutes' then
    return;
  end if;
  insert into access_logs (user_id, ip, ip_raw, user_agent, session_id, event)
  values (v_uid, v_inet, left(v_ip, 100), left(public.request_header('user-agent'), 300), v_sess,
          left(coalesce(nullif(trim(p_event), ''), 'uso'), 40));
  if random() < 0.01 then perform public.purge_access_logs(); end if;
end $$;

-- Consulta só pelo administrador geral (com segundo fator), com motivo, e fica no histórico
create or replace function public.admin_access_logs(p_user uuid, p_reason text)
returns table (created_at timestamptz, ip text, event text, session_id text, user_agent text, legal_hold boolean)
language plpgsql security definer set search_path = public as $$
declare me members%rowtype;
begin
  if not public.is_super_admin() then raise exception 'Somente o administrador geral consulta registros de acesso.'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 10 then
    raise exception 'Informe o motivo da consulta (ordem judicial, requisição legal ou apuração de fraude).';
  end if;
  select * into me from members where user_id = auth.uid();
  insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
  values (me.church_id, me.user_id, me.full_name, 'consultou os registros de acesso de',
          coalesce((select full_name from members where user_id = p_user), p_user::text), left(trim(p_reason), 300));
  return query select a.created_at, coalesce(host(a.ip), a.ip_raw), a.event, a.session_id, a.user_agent, a.legal_hold
    from access_logs a where a.user_id = p_user order by a.created_at desc limit 500;
end $$;

-- Preservação legal: impede a limpeza dos 6 meses enquanto houver ordem ou requisição
create or replace function public.set_access_hold(p_user uuid, p_on boolean, p_reason text) returns int
language plpgsql security definer set search_path = public as $$
declare me members%rowtype; n int;
begin
  if not public.is_super_admin() then raise exception 'Somente o administrador geral preserva registros.'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 10 then raise exception 'Informe o motivo (ex.: número do processo).'; end if;
  select * into me from members where user_id = auth.uid();
  perform set_config('app.registros_manutencao', '1', true);
  update access_logs set legal_hold = p_on, hold_reason = case when p_on then left(trim(p_reason), 300) else null end
   where user_id = p_user;
  get diagnostics n = row_count;
  perform set_config('app.registros_manutencao', '', true);
  insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
  values (me.church_id, me.user_id, me.full_name,
          case when p_on then 'preservou os registros de acesso de' else 'liberou a preservação dos registros de' end,
          coalesce((select full_name from members where user_id = p_user), p_user::text), left(trim(p_reason), 300));
  return n;
end $$;

-- limpeza diária automática, se o agendador do Supabase (pg_cron) estiver ligado
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('tdp-limpa-registros-acesso', '17 3 * * *', 'select public.purge_access_logs()');
  end if;
exception when others then null;
end $$;

-- ---------- 2) Sinal de idade (Apple Declared Age Range / Google Play Age Signals) ----------
alter table public.members add column if not exists age_status text
  check (age_status in ('adult', 'minor', 'unknown'));
alter table public.members add column if not exists age_source text;        -- ex.: apple:confirmed, google:TIER_A, declaracao
alter table public.members add column if not exists age_checked_at timestamptz;

create or replace function public.record_age_check(p_status text, p_source text default null) returns text
language plpgsql security definer set search_path = public as $$
declare me members%rowtype; v_status text := case when p_status in ('adult', 'minor', 'unknown') then p_status else 'unknown' end;
begin
  select * into me from members where user_id = auth.uid();
  if me.user_id is null then raise exception 'Cadastro não encontrado'; end if;
  -- um sinal de "adulto" do sistema não é rebaixado por uma checagem posterior sem resposta
  if v_status = 'unknown' and me.age_status = 'adult' then return me.age_status; end if;
  update members set age_status = v_status, age_source = left(coalesce(p_source, 'declaracao'), 40), age_checked_at = now()
   where user_id = auth.uid();
  if v_status = 'adult' and me.status = 'pending' and coalesce((select auto_approve from platform_settings where id = 1), true) then
    -- liberação automática: nome aprovado pelo robô no cadastro + maioridade confirmada pelo sistema do celular
    perform set_config('app.sistema', '1', true);
    update members set status = 'approved' where user_id = auth.uid();
    perform set_config('app.sistema', '', true);
    insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
    values (me.church_id, null, 'Robô de liberação', 'liberou a entrada de', me.full_name, 'maioridade confirmada: ' || left(coalesce(p_source, ''), 40));
  end if;
  if v_status = 'minor' then
    -- app para maiores de 18: a conta fica suspensa e o administrador é avisado
    perform set_config('app.sistema', '1', true);
    update members set status = 'suspended' where user_id = auth.uid() and role = 'member';
    perform set_config('app.sistema', '', true);
    insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
    values (me.church_id, null, 'Verificação de idade', 'suspendeu (menor de 18 anos pelo sistema do celular)', me.full_name,
            left(coalesce(p_source, ''), 40));
  end if;
  return v_status;
end $$;

-- ---------- 3) Denúncias, evidências e contestações ----------
alter table public.reports alter column professional_id drop not null;
alter table public.reports add column if not exists protocol text;
alter table public.reports add column if not exists category text not null default 'outro';
alter table public.reports add column if not exists severity text not null default 'normal';
alter table public.reports add column if not exists review_user_id uuid;      -- avaliação denunciada (autor)
alter table public.reports add column if not exists reporter_name text;       -- denúncia de quem não tem conta
alter table public.reports add column if not exists reporter_contact text;
alter table public.reports add column if not exists reporter_ip text;
alter table public.reports add column if not exists target_link text;
alter table public.reports add column if not exists evidence jsonb;          -- cópia do perfil no momento da denúncia
alter table public.reports add column if not exists auto_hidden boolean not null default false;
alter table public.reports add column if not exists fraudulent boolean not null default false;
alter table public.reports add column if not exists resolution text;
alter table public.reports add column if not exists resolved_by uuid;
alter table public.reports add column if not exists resolved_by_name text;
alter table public.reports add column if not exists resolved_at timestamptz;
alter table public.reports add column if not exists updated_at timestamptz not null default now();
alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check
  check (status in ('open', 'in_review', 'resolved', 'dismissed'));
alter table public.reports drop constraint if exists reports_category_check;
alter table public.reports add constraint reports_category_check check (category in
  ('menor', 'conteudo_intimo', 'crime_grave', 'golpe', 'falso', 'ofensa', 'propaganda', 'avaliacao', 'outro'));
alter table public.reports drop constraint if exists reports_severity_check;
alter table public.reports add constraint reports_severity_check check (severity in ('critica', 'alta', 'normal'));
alter table public.reports alter column details type text;
alter table public.reports drop constraint if exists reports_details_check;
alter table public.reports add constraint reports_details_check check (char_length(details) <= 1000);
create sequence if not exists public.protocol_seq;
create or replace function public.new_protocol(p_prefix text) returns text
language sql volatile set search_path = public as $$
  select p_prefix || '-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.protocol_seq')::text, 6, '0')
$$;
create unique index if not exists reports_protocol_idx on public.reports (protocol);
update public.reports set protocol = public.new_protocol('DEN') where protocol is null;
create index if not exists reports_status_idx on public.reports (status, severity, created_at);


create or replace function public.report_severity(p_category text) returns text
language sql immutable as $$
  select case when p_category in ('menor', 'conteudo_intimo', 'crime_grave') then 'critica'
              when p_category in ('golpe', 'falso') then 'alta' else 'normal' end
$$;

-- histórico de cada denúncia (só cresce)
create table if not exists public.report_actions (
  id bigserial primary key,
  report_id uuid not null references public.reports(id) on delete cascade,
  actor_id uuid,
  actor_name text,
  action text not null,
  note text,
  created_at timestamptz not null default now()
);
alter table public.report_actions enable row level security;
drop policy if exists report_actions_staff on public.report_actions;
create policy report_actions_staff on public.report_actions for select to authenticated
  using (public.has_perm('moderate'));

-- Abre a denúncia: protocolo, gravidade, cópia do perfil (evidência) e, nos casos graves,
-- ocultação preventiva imediata até a revisão humana (exceto de quem já fez denúncias falsas).
create or replace function public.open_report(p_professional uuid, p_category text, p_details text, p_review_user uuid,
  p_reporter uuid, p_name text, p_contact text, p_link text) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_cat text := case when p_category in ('menor', 'conteudo_intimo', 'crime_grave', 'golpe', 'falso', 'ofensa', 'propaganda', 'avaliacao', 'outro')
                     then p_category else 'outro' end;
  v_sev text := public.report_severity(v_cat);
  v_id uuid; v_prot text := public.new_protocol('DEN'); v_ev jsonb; v_hide boolean := false; v_church uuid;
begin
  if p_professional is not null then
    select to_jsonb(p) - 'rating_avg' - 'rating_service' - 'rating_quality' - 'rating_count', p.church_id
      into v_ev, v_church from professionals p where p.id = p_professional;
    if p_review_user is not null then
      v_ev := coalesce(v_ev, '{}'::jsonb) || jsonb_build_object('avaliacao',
        (select to_jsonb(r) from reviews r where r.professional_id = p_professional and r.user_id = p_review_user));
    end if;
  end if;
  v_hide := v_sev = 'critica' and p_professional is not null and (p_reporter is null or
    (select count(*) from reports where reporter_id = p_reporter and fraudulent) < 2);
  insert into reports (reporter_id, professional_id, reason, category, severity, details, review_user_id,
                       reporter_name, reporter_contact, reporter_ip, target_link, evidence, protocol, auto_hidden)
  values (p_reporter, p_professional, v_cat, v_cat, v_sev, left(trim(coalesce(p_details, '')), 1000), p_review_user,
          left(p_name, 80), left(p_contact, 120), left(public.request_ip(), 100), left(p_link, 300), v_ev, v_prot, v_hide)
  returning id into v_id;
  insert into report_actions (report_id, actor_name, action, note) values (v_id, 'Sistema', 'aberta', v_sev);
  if v_hide then
    perform set_config('app.sistema', '1', true);
    if p_review_user is not null then
      update reviews set hidden = true where professional_id = p_professional and user_id = p_review_user;
    else
      update professionals set status = 'hidden',
             moderation_note = 'Oculto preventivamente por denúncia grave, aguardando análise (' || v_prot || ').'
       where id = p_professional and status = 'published';
    end if;
    perform set_config('app.sistema', '', true);
    insert into report_actions (report_id, actor_name, action, note)
    values (v_id, 'Sistema', 'ocultação preventiva', 'Denúncia grave: conteúdo retirado até a revisão humana.');
    insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
    values (v_church, null, 'Sistema de denúncias', 'ocultou preventivamente', coalesce(v_ev ->> 'display_name', ''), v_prot);
  end if;
  return json_build_object('id', v_id, 'protocol', v_prot, 'severity', v_sev, 'hidden', v_hide);
end $$;
revoke execute on function public.open_report(uuid, text, text, uuid, uuid, text, text, text) from public, anon, authenticated;

-- Denúncia de quem está no app
create or replace function public.submit_report(p_professional uuid, p_category text, p_details text default null,
  p_review_user uuid default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_approved() then raise exception 'Sem permissão'; end if;
  if not exists (select 1 from professionals where id = p_professional and church_id = public.my_church()) then
    raise exception 'Perfil não encontrado';
  end if;
  if (select count(*) from reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Limite de 10 denúncias por dia. Se for urgente, escreva para o canal de segurança.';
  end if;
  perform public.log_access('denuncia');
  return public.open_report(p_professional, p_category, p_details, p_review_user, auth.uid(), null, null, null);
end $$;

-- Denúncia de quem NÃO tem conta (site /denuncias): conteúdo íntimo, golpe, perfil falso etc.
create or replace function public.public_report(p_name text, p_contact text, p_category text, p_description text,
  p_link text default null) returns json
language plpgsql security definer set search_path = public as $$
declare v_ip text := public.request_ip();
begin
  if char_length(trim(coalesce(p_description, ''))) < 10 then raise exception 'Descreva o que aconteceu (pelo menos 10 letras).'; end if;
  if char_length(trim(coalesce(p_contact, ''))) < 5 then raise exception 'Informe um e-mail ou telefone para resposta.'; end if;
  if v_ip is not null and (select count(*) from reports where reporter_ip = v_ip and reporter_id is null
                            and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Limite de denúncias por dia atingido. Escreva para o canal de segurança.';
  end if;
  return public.open_report(null, p_category, p_description, null, null, trim(p_name), trim(p_contact), trim(p_link));
end $$;
grant execute on function public.public_report(text, text, text, text, text) to anon, authenticated;

-- Decisão humana (equipe com permissão de moderar)
create or replace function public.decide_report(p_id uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r reports%rowtype; me members%rowtype; v_status text;
begin
  if not public.has_perm('moderate') then raise exception 'Você não tem permissão para tratar denúncias.'; end if;
  select * into r from reports where id = p_id for update;
  if r.id is null then raise exception 'Denúncia não encontrada'; end if;
  select * into me from members where user_id = auth.uid();
  v_status := case p_decision
    when 'in_review' then 'in_review' when 'hide' then 'resolved' when 'resolve' then 'resolved'
    when 'restore' then 'dismissed' when 'dismiss' then 'dismissed' when 'dismiss_fraud' then 'dismissed'
    else null end;
  if v_status is null then raise exception 'Decisão inválida'; end if;
  if p_decision in ('hide', 'dismiss_fraud', 'restore') and char_length(trim(coalesce(p_note, ''))) < 5 then
    raise exception 'Escreva o motivo da decisão.';
  end if;
  perform set_config('app.sistema', '1', true);
  if p_decision = 'hide' and r.professional_id is not null then
    if r.review_user_id is not null then
      update reviews set hidden = true where professional_id = r.professional_id and user_id = r.review_user_id;
    else
      update professionals set status = 'hidden', moderation_note = left('Oculto por denúncia (' || r.protocol || '): ' || trim(p_note), 300)
       where id = r.professional_id;
    end if;
  elsif p_decision in ('restore', 'dismiss', 'dismiss_fraud') and r.auto_hidden and r.professional_id is not null then
    -- denúncia improcedente: desfaz a ocultação preventiva
    if r.review_user_id is not null then
      update reviews set hidden = false where professional_id = r.professional_id and user_id = r.review_user_id;
    else
      update professionals set status = 'published', moderation_note = null
       where id = r.professional_id and status = 'hidden';
    end if;
  end if;
  perform set_config('app.sistema', '', true);
  update reports set status = v_status, fraudulent = (p_decision = 'dismiss_fraud') or fraudulent,
         resolution = coalesce(left(trim(p_note), 500), resolution), updated_at = now(),
         resolved_by = case when v_status in ('resolved', 'dismissed') then me.user_id else resolved_by end,
         resolved_by_name = case when v_status in ('resolved', 'dismissed') then me.full_name else resolved_by_name end,
         resolved_at = case when v_status in ('resolved', 'dismissed') then now() else resolved_at end
   where id = p_id;
  insert into report_actions (report_id, actor_id, actor_name, action, note)
  values (p_id, me.user_id, me.full_name, p_decision, left(p_note, 500));
  insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
  values (me.church_id, me.user_id, me.full_name, 'tratou a denúncia', r.protocol, p_decision || coalesce(': ' || left(p_note, 200), ''));
end $$;

-- Reincidência: denúncias procedentes contra o mesmo profissional
create or replace function public.report_history(p_professional uuid) returns json
language sql stable security definer set search_path = public as $$
  select case when public.has_perm('moderate') then json_build_object(
    'total', count(*), 'procedentes', count(*) filter (where status = 'resolved'),
    'falsas', count(*) filter (where fraudulent)) end
  from reports where professional_id = p_professional
$$;

-- Contestação (revisão humana de decisões automáticas ou da equipe)
create table if not exists public.appeals (
  id uuid primary key default gen_random_uuid(),
  protocol text unique,
  user_id uuid not null references public.members(user_id) on delete cascade,
  kind text not null check (kind in ('texto_recusado', 'imagem_recusada', 'perfil_oculto', 'conta_suspensa', 'avaliacao_oculta', 'outro')),
  ref_id text,
  content text check (char_length(content) <= 2000),
  message text not null check (char_length(message) between 5 and 1000),
  status text not null default 'open' check (status in ('open', 'accepted', 'rejected')),
  decision text check (char_length(decision) <= 500),
  decided_by uuid,
  decided_by_name text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.appeals enable row level security;
drop policy if exists appeals_select on public.appeals;
create policy appeals_select on public.appeals for select to authenticated
  using (user_id = auth.uid() or public.has_perm('moderate'));

create or replace function public.submit_appeal(p_kind text, p_message text, p_ref text default null, p_content text default null)
returns text
language plpgsql security definer set search_path = public as $$
declare v_prot text;
begin
  if not exists (select 1 from members where user_id = auth.uid()) then raise exception 'Sem cadastro'; end if;
  if (select count(*) from appeals where user_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Limite de 5 contestações por dia.';
  end if;
  v_prot := public.new_protocol('CON');
  insert into appeals (protocol, user_id, kind, ref_id, content, message)
  values (v_prot, auth.uid(), case when p_kind in ('texto_recusado', 'imagem_recusada', 'perfil_oculto', 'conta_suspensa', 'avaliacao_oculta')
          then p_kind else 'outro' end, left(p_ref, 200), left(p_content, 2000), left(trim(p_message), 1000));
  return v_prot;
end $$;

create or replace function public.decide_appeal(p_id uuid, p_accept boolean, p_decision text) returns void
language plpgsql security definer set search_path = public as $$
declare a appeals%rowtype; me members%rowtype;
begin
  if not public.has_perm('moderate') then raise exception 'Você não tem permissão para decidir contestações.'; end if;
  if char_length(trim(coalesce(p_decision, ''))) < 5 then raise exception 'Explique a decisão para a pessoa.'; end if;
  select * into a from appeals where id = p_id for update;
  if a.id is null or a.status <> 'open' then raise exception 'Contestação não encontrada ou já decidida'; end if;
  select * into me from members where user_id = auth.uid();
  update appeals set status = case when p_accept then 'accepted' else 'rejected' end, decision = left(trim(p_decision), 500),
         decided_by = me.user_id, decided_by_name = me.full_name, decided_at = now() where id = p_id;
  if p_accept and a.kind = 'perfil_oculto' then
    perform set_config('app.sistema', '1', true);
    update professionals set status = 'published', moderation_note = null where user_id = a.user_id and status = 'hidden';
    perform set_config('app.sistema', '', true);
  end if;
  insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
  values (me.church_id, me.user_id, me.full_name, case when p_accept then 'aceitou a contestação' else 'negou a contestação' end,
          a.protocol, left(p_decision, 200));
end $$;

-- ---------- 4) Contatos só por função, com limite (contra cópia automatizada da base) ----------
alter table public.profile_events drop constraint if exists profile_events_kind_check;
alter table public.profile_events add constraint profile_events_kind_check check (kind in ('view', 'contact', 'reveal'));

create or replace function public.professional_contacts(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare p professionals%rowtype; v_n int;
begin
  select * into p from professionals where id = p_id;
  if p.id is null then return null; end if;
  if p.user_id = auth.uid() or public.is_staff_of_church(p.church_id) then
    return json_build_object('whatsapp', p.whatsapp, 'phone', p.phone, 'email', p.email);
  end if;
  if not public.can_see_professional(p_id) then return null; end if;
  select count(distinct professional_id) into v_n from profile_events
   where viewer_id = auth.uid() and kind = 'reveal' and created_at > now() - interval '1 hour';
  if v_n >= 60 and not exists (select 1 from profile_events where viewer_id = auth.uid() and kind = 'reveal'
                                 and professional_id = p_id and created_at > now() - interval '1 hour') then
    raise exception 'Muitos perfis abertos em pouco tempo. Tente de novo mais tarde.';
  end if;
  insert into profile_events (professional_id, viewer_id, kind) values (p_id, auth.uid(), 'reveal');
  return json_build_object('whatsapp', p.whatsapp, 'phone', p.phone, 'email', p.email);
end $$;

create or replace function public.my_professional() returns json
language sql stable security definer set search_path = public as $$
  select to_json(p) from professionals p where p.user_id = auth.uid() limit 1
$$;


-- ---------- 5) Aceite eletrônico com histórico (versão 2026-12.3) ----------
-- Cada aceite fica guardado com versão e SHA-256 do texto aceito; nada é sobrescrito. Sem chave para members:
-- a prova do aceite é conservada para o exercício regular de direitos (LGPD, art. 7º, VI) mesmo após a exclusão.
alter table public.members add column if not exists marketing_opt_in boolean not null default false;
create table if not exists public.legal_acceptances (
  id bigserial primary key,
  user_id uuid not null,
  terms_version text not null,
  privacy_version text not null,
  terms_hash text,
  privacy_hash text,
  age_declared boolean not null,
  marketing boolean not null default false,
  ip text,
  user_agent text,
  accepted_at timestamptz not null default now()
);
create index if not exists legal_acceptances_user_idx on public.legal_acceptances (user_id, accepted_at desc);
alter table public.legal_acceptances enable row level security;
drop policy if exists legal_acceptances_own on public.legal_acceptances;
create policy legal_acceptances_own on public.legal_acceptances for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());
revoke insert, update, delete on public.legal_acceptances from anon, authenticated;

-- consentimentos opcionais e revogações (histórico, sem apagar)
create table if not exists public.consent_events (
  id bigserial primary key,
  user_id uuid not null,
  kind text not null check (kind in ('marketing', 'assistente')),
  granted boolean not null,
  created_at timestamptz not null default now()
);
alter table public.consent_events enable row level security;
drop policy if exists consent_events_own on public.consent_events;
create policy consent_events_own on public.consent_events for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());
revoke insert, update, delete on public.consent_events from anon, authenticated;

create or replace function public.legal_immutable() returns trigger language plpgsql as $$
begin raise exception 'Registros de aceite e consentimento não podem ser alterados nem apagados'; end $$;
drop trigger if exists legal_acceptances_immutable on public.legal_acceptances;
create trigger legal_acceptances_immutable before update or delete on public.legal_acceptances
  for each row execute function public.legal_immutable();
drop trigger if exists consent_events_immutable on public.consent_events;
create trigger consent_events_immutable before update or delete on public.consent_events
  for each row execute function public.legal_immutable();

create or replace function public.accept_legal(p_terms_version text, p_privacy_version text, p_terms_hash text,
  p_privacy_hash text, p_age_declared boolean, p_marketing boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare me members%rowtype;
begin
  select * into me from members where user_id = auth.uid();
  if me.user_id is null then raise exception 'Cadastro não encontrado'; end if;
  if not coalesce(p_age_declared, false) then raise exception 'É preciso declarar ter 18 anos ou mais.'; end if;
  insert into legal_acceptances (user_id, terms_version, privacy_version, terms_hash, privacy_hash, age_declared, marketing, ip, user_agent)
  values (auth.uid(), left(p_terms_version, 20), left(p_privacy_version, 20), left(p_terms_hash, 64), left(p_privacy_hash, 64),
          true, coalesce(p_marketing, false), left(public.request_ip(), 100), left(public.request_header('user-agent'), 300));
  if coalesce(p_marketing, false) is distinct from me.marketing_opt_in then
    insert into consent_events (user_id, kind, granted) values (auth.uid(), 'marketing', coalesce(p_marketing, false));
  end if;
  perform set_config('app.sistema', '1', true);
  update members set terms_version = left(p_terms_version, 20), terms_accepted_at = now(),
         marketing_opt_in = coalesce(p_marketing, false) where user_id = auth.uid();
  perform set_config('app.sistema', '', true);
  perform public.log_access('aceite');
end $$;

create or replace function public.record_consent(p_kind text, p_granted boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('marketing', 'assistente') then raise exception 'Tipo de consentimento inválido'; end if;
  if not exists (select 1 from members where user_id = auth.uid()) then return; end if;
  insert into consent_events (user_id, kind, granted) values (auth.uid(), p_kind, coalesce(p_granted, false));
end $$;

create or replace function public.set_marketing(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from members where user_id = auth.uid()) then raise exception 'Cadastro não encontrado'; end if;
  insert into consent_events (user_id, kind, granted) values (auth.uid(), 'marketing', coalesce(p_on, false));
  perform set_config('app.sistema', '1', true);
  update members set marketing_opt_in = coalesce(p_on, false) where user_id = auth.uid();
  perform set_config('app.sistema', '', true);
end $$;


-- ---------- 6) Publicidade por profissão (matriz configurável pelo administrador geral) ----------
-- Sem linha para a categoria = tudo liberado, exceto promessa de resultado (nunca, publicidade enganosa).
-- Hoje o app tem o selo de desconto: ele é bloqueado no banco quando a regra da categoria não permite.
-- Os demais itens ficam configurados para os recursos futuros (preço, depoimentos, antes e depois etc.).
create table if not exists public.ad_rules (
  category text primary key,
  allow_price boolean not null default true,
  allow_discount boolean not null default true,
  allow_promotions boolean not null default true,
  allow_testimonials boolean not null default true,
  allow_client_photos boolean not null default true,
  allow_before_after boolean not null default true,
  allow_titles boolean not null default true,
  allow_registration boolean not null default true,
  allow_result_promises boolean not null default false,
  allow_sponsored boolean not null default true,
  note text,
  updated_by_name text,
  updated_at timestamptz not null default now()
);
alter table public.ad_rules enable row level security;
drop policy if exists ad_rules_read on public.ad_rules;
create policy ad_rules_read on public.ad_rules for select to authenticated using (true);
revoke insert, update, delete on public.ad_rules from anon, authenticated;
-- advocacia: Provimento 205/2021 do CFOAB (sem preço, desconto e promoção como captação de clientela)
insert into public.ad_rules (category, allow_price, allow_discount, allow_promotions, allow_testimonials, allow_before_after, allow_sponsored, note)
values ('juridico', false, false, false, false, false, false, 'Provimento 205/2021 do CFOAB: vedada a captação de clientela por preço, desconto ou promoção.')
on conflict (category) do nothing;

create or replace function public.set_ad_rule(p_category text, p_field text, p_value boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me members%rowtype;
begin
  if not public.is_super_admin() then raise exception 'Somente o administrador geral altera as regras de publicidade.'; end if;
  if p_field not in ('allow_price', 'allow_discount', 'allow_promotions', 'allow_testimonials', 'allow_client_photos',
                     'allow_before_after', 'allow_titles', 'allow_registration', 'allow_result_promises', 'allow_sponsored') then
    raise exception 'Regra inválida';
  end if;
  select * into me from members where user_id = auth.uid();
  insert into ad_rules (category) values (p_category) on conflict (category) do nothing;
  execute format('update ad_rules set %I = $1, updated_by_name = $2, updated_at = now() where category = $3', p_field)
    using p_value, me.full_name, p_category;
  if p_field = 'allow_discount' and not p_value then
    perform set_config('app.sistema', '1', true);
    update professionals set discount_pct = 0 where category = p_category and discount_pct > 0;
    perform set_config('app.sistema', '', true);
  end if;
  insert into admin_log (church_id, actor_id, actor_name, action, target_name, details)
  values (me.church_id, me.user_id, me.full_name, 'alterou a regra de publicidade de', p_category, p_field || ' = ' || p_value);
end $$;


-- ---------- 7) Liberação automática e avisos do robô ----------
alter table public.platform_settings add column if not exists auto_approve boolean not null default true;

-- Avisos com o motivo de uma retenção, entregues no app e enviados por e-mail pela função
-- "avisar-robo" (Database Webhook do Supabase em INSERT nesta tabela).
create table if not exists public.robot_notices (
  id bigserial primary key,
  user_id uuid not null references public.members(user_id) on delete cascade,
  kind text not null check (kind in ('perfil', 'imagem', 'cadastro')),
  reason text not null,
  email text,
  email_status text not null default 'pendente',
  push_status text not null default 'pendente',
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists robot_notices_user_idx on public.robot_notices (user_id, created_at desc);
alter table public.robot_notices enable row level security;
drop policy if exists robot_notices_own on public.robot_notices;
create policy robot_notices_own on public.robot_notices for select to authenticated
  using (user_id = auth.uid() or public.has_perm('moderate'));
revoke insert, update, delete on public.robot_notices from anon, authenticated;

create or replace function public.notice_seen(p_id bigint) returns void
language sql security definer set search_path = public as $$
  update robot_notices set seen = true where id = p_id and user_id = auth.uid()
$$;

-- perfil retido pelo robô: aviso com o motivo para o e-mail do perfil
create or replace function public.notify_profile_hold() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' and new.moderation_note is not null
     and (tg_op = 'INSERT' or old.status is distinct from 'pending' or old.moderation_note is distinct from new.moderation_note) then
    insert into robot_notices (user_id, kind, reason, email)
    values (new.user_id, 'perfil',
            'Seu perfil não foi publicado automaticamente: o robô de moderação encontrou termos que precisam ser conferidos na descrição, nos serviços ou nos contatos. Revise o texto em Meu perfil ou toque em "Pedir revisão" para um administrador analisar.',
            new.email);
  end if;
  return null;
end $$;
drop trigger if exists notify_profile_hold on public.professionals;
create trigger notify_profile_hold after insert or update on public.professionals
  for each row execute function public.notify_profile_hold();

-- imagem recusada: aviso com o motivo
create or replace function public.notify_image_rejected() returns trigger
language plpgsql security definer set search_path = public as $$
declare p professionals%rowtype;
begin
  if new.status = 'rejected' and old.status is distinct from 'rejected' then
    select * into p from professionals where user_id = new.user_id limit 1;
    insert into robot_notices (user_id, kind, reason, email)
    values (new.user_id, 'imagem',
            'Uma imagem sua não foi aceita' || coalesce(': ' || new.reason, '') || '. Envie outra em Meu perfil › Editar perfil ou toque em "Pedir revisão".',
            p.email);
  end if;
  return null;
end $$;
drop trigger if exists notify_image_rejected on public.image_reviews;
create trigger notify_image_rejected after update on public.image_reviews
  for each row execute function public.notify_image_rejected();

create or replace function public.apply_column_privileges() returns void
language plpgsql security definer set search_path = public as $$
begin
  revoke select on public.members from authenticated, anon;
  grant select (user_id, church_id, full_name, status, role, kind, invited_by, congregation_id, can_message, created_at,
                perm_approve, perm_moderate, perm_delete, perm_feedback, perm_phone, confidentiality_accepted_at,
                terms_version, terms_accepted_at, founder)
    on public.members to authenticated;
  grant select (age_status, age_checked_at, marketing_opt_in) on public.members to authenticated;
  -- contatos dos profissionais (WhatsApp, telefone, e-mail) só por professional_contacts, com limite
  revoke select on public.professionals from authenticated, anon;
  execute (select 'grant select (' || string_agg(quote_ident(column_name), ', ') || ') on public.professionals to authenticated'
             from information_schema.columns
            where table_schema = 'public' and table_name = 'professionals' and column_name not in ('whatsapp', 'phone', 'email'));
end $$;
select public.apply_column_privileges();
update public.platform_settings set require_admin_mfa = true;   -- segundo fator obrigatório (2026-12.3)

-- ---------- Armazenamento de fotos e banners ----------
-- Bucket privado: as imagens só abrem para usuários logados (URLs assinadas).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profiles', 'profiles', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists profiles_read on storage.objects;
-- a imagem só aparece para os outros depois de liberada pelo robô (ou pelo administrador)
create policy profiles_read on storage.objects for select to authenticated
  using (bucket_id = 'profiles' and public.is_approved() and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_church_admin(public.my_church())
    or public.image_approved(name)));

drop policy if exists profiles_insert on storage.objects;
create policy profiles_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'profiles' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists profiles_update on storage.objects;
create policy profiles_update on storage.objects for update to authenticated
  using (bucket_id = 'profiles' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists profiles_delete on storage.objects;
create policy profiles_delete on storage.objects for delete to authenticated
  using (bucket_id = 'profiles' and ((storage.foldername(name))[1] = auth.uid()::text or public.has_perm('delete')));  -- o administrador apaga as fotos ao excluir uma conta

-- ---------- Primeiro acesso do dono da plataforma ----------
-- 1) Crie a comunidade (uma vez só):
--    insert into churches (name, city, code, is_default) values ('Talentos do Pai', 'Goiânia', 'TALENTOS', true);
-- 2) Entre no app com seu celular e toque em "Quero fazer parte!".
-- 3) Promova-se a administrador geral (troque pelo seu número com 55):
--    update members set role = 'super_admin', status = 'approved'
--    where phone = '5562999999999';
