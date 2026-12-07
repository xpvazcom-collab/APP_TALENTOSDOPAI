-- Testes de avisos: quem envia, para quem chega e quem vê. Rode depois de 01, 02 e 03.
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
select public.apply_column_privileges();
create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claims', '{"aal":"aal2"}', false); end $$;

-- Igreja C com duas congregações: Paulo (pastor), Mara (C1, profissional), Nilo (C2), Olga (convidada, C1), Quim (pendente)
select pg_temp.como('');
insert into churches (id, name, code) values ('10000000-0000-0000-0000-00000000000c', 'Igreja C', 'IGREJAC');
insert into congregations (id, church_id, name, is_main) values
  ('20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-00000000000c', 'C Sede', true),
  ('20000000-0000-0000-0000-0000000000c2', '10000000-0000-0000-0000-00000000000c', 'C Bairro', false);
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-0000000000c0', '5562900000200'),
  ('00000000-0000-0000-0000-0000000000c1', '5562900000201'),
  ('00000000-0000-0000-0000-0000000000c2', '5562900000202'),
  ('00000000-0000-0000-0000-0000000000c3', '5562900000203'),
  ('00000000-0000-0000-0000-0000000000c4', '5562900000204');
insert into members (user_id, church_id, full_name, status, role, kind, congregation_id) values
  ('00000000-0000-0000-0000-0000000000c0', '10000000-0000-0000-0000-00000000000c', 'Paulo Pastor', 'approved', 'assistant', 'member', '20000000-0000-0000-0000-0000000000c1'),
  ('00000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-00000000000c', 'Mara Membro', 'approved', 'member', 'member', '20000000-0000-0000-0000-0000000000c1'),
  ('00000000-0000-0000-0000-0000000000c2', '10000000-0000-0000-0000-00000000000c', 'Nilo Membro', 'approved', 'member', 'member', '20000000-0000-0000-0000-0000000000c2'),
  ('00000000-0000-0000-0000-0000000000c3', '10000000-0000-0000-0000-00000000000c', 'Olga Convidada', 'approved', 'member', 'guest', '20000000-0000-0000-0000-0000000000c1'),
  ('00000000-0000-0000-0000-0000000000c4', '10000000-0000-0000-0000-00000000000c', 'Quim Pendente', 'pending', 'member', 'member', '20000000-0000-0000-0000-0000000000c2');
update members set perm_approve = true, perm_moderate = true, perm_feedback = true where full_name = 'Paulo Pastor';
insert into professionals (user_id, church_id, display_name, profession, category, whatsapp, email, consent, status)
values ('00000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-00000000000c', 'Mara', 'Nutricionista', 'saude', '62900000201', 'm@x.com', true, 'published');

set role authenticated;

-- 1) pastor sem liberação não envia, e não consegue se liberar sozinho
select pg_temp.como('00000000-0000-0000-0000-0000000000c0');
do $$ begin
  begin perform send_announcement('Oi', 'Mensagem'); raise exception 'FALHOU: pastor enviou sem liberação';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
update members set can_message = true where user_id = auth.uid();
do $$ begin if (select can_message from members where user_id = auth.uid()) then raise exception 'FALHOU: pastor se liberou'; end if; end $$;

-- 2) membro comum não envia
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  begin perform send_announcement('Oi', 'Mensagem'); raise exception 'FALHOU: membro enviou aviso';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;

-- 3) administrador geral libera o pastor
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
update members set can_message = true where full_name = 'Paulo Pastor';
do $$ begin if not (select can_message from members where full_name = 'Paulo Pastor') then raise exception 'FALHOU: geral não liberou'; end if; end $$;

-- 4) contagem por grupo (pastor não conta, pendente não conta)
select pg_temp.como('00000000-0000-0000-0000-0000000000c0');
do $$ begin
  if count_announcement_recipients('all') <> 3 then raise exception 'FALHOU: todos = %', count_announcement_recipients('all'); end if;
  if count_announcement_recipients('members') <> 2 then raise exception 'FALHOU: membros'; end if;
  if count_announcement_recipients('guests') <> 1 then raise exception 'FALHOU: convidados'; end if;
  if count_announcement_recipients('professionals') <> 1 then raise exception 'FALHOU: profissionais'; end if;
  if count_announcement_recipients('professionals', null, null, 'juridico') <> 0 then raise exception 'FALHOU: área'; end if;
  if count_announcement_recipients('professionals', null, null, 'saude') <> 1 then raise exception 'FALHOU: área saúde'; end if;
  if count_announcement_recipients('all', null, '20000000-0000-0000-0000-0000000000c1') <> 2 then raise exception 'FALHOU: congregação'; end if;
end $$;

-- 5) pastor não envia para outra igreja nem para congregação de outra igreja
do $$ begin
  begin perform send_announcement('Oi', 'Msg', 'all', '10000000-0000-0000-0000-00000000000a'); raise exception 'FALHOU: pastor enviou para outra igreja';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;

-- 6) pastor avisa só os convidados: só a Olga recebe
select send_announcement('Culto de visitantes', 'Domingo às 18h, venha!', 'guests');
select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
do $$ begin
  if (select count(*) from announcements where title = 'Culto de visitantes') <> 1 then raise exception 'FALHOU: convidada não vê o aviso'; end if;
  if unread_announcements() <> 1 then raise exception 'FALHOU: não lido da convidada'; end if;
end $$;
select mark_announcement_read((select id from announcements where title = 'Culto de visitantes'));
do $$ begin if unread_announcements() <> 0 then raise exception 'FALHOU: marcar como lido'; end if; end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  if exists (select 1 from announcements where title = 'Culto de visitantes') then raise exception 'FALHOU: membro viu aviso de convidados'; end if;
end $$;
select mark_announcement_read((select id from announcements where title = 'Culto de visitantes'));
do $$ begin if exists (select 1 from announcement_reads) then raise exception 'FALHOU: leu aviso que não é dele'; end if; end $$;

-- 7) administrador geral avisa todos os administradores de todas as igrejas
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
select send_announcement('Reunião de pastores', 'Sábado às 9h no escritório.', 'admins');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');  -- Bruno, administrador da igreja A
do $$ begin if not exists (select 1 from announcements where title = 'Reunião de pastores') then raise exception 'FALHOU: pastor da igreja A não recebeu'; end if; end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c0');
do $$ begin if not exists (select 1 from announcements where title = 'Reunião de pastores') then raise exception 'FALHOU: pastor da igreja C não recebeu'; end if; end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
do $$ begin if exists (select 1 from announcements where title = 'Reunião de pastores') then raise exception 'FALHOU: membro viu aviso dos pastores'; end if; end $$;

-- 8) aviso para todas as igrejas chega na igreja B; pendente não recebe
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
select send_announcement('Bem-vindos', 'O app está no ar.');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');  -- Carla, igreja B
do $$ begin if not exists (select 1 from announcements where title = 'Bem-vindos') then raise exception 'FALHOU: igreja B não recebeu'; end if; end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c4');
do $$ begin if exists (select 1 from announcements where title = 'Bem-vindos') then raise exception 'FALHOU: pendente recebeu aviso'; end if; end $$;

-- 9) ninguém grava aviso direto na tabela; membro não apaga aviso; pastor apaga o próprio
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  begin insert into announcements (title, body) values ('Falso', 'Falso'); raise exception 'FALHOU: gravou aviso direto';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
delete from announcements where title = 'Bem-vindos';
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
do $$ begin if not exists (select 1 from announcements where title = 'Bem-vindos') then raise exception 'FALHOU: membro apagou aviso'; end if; end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c0');
delete from announcements where title = 'Culto de visitantes';
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
do $$ begin if exists (select 1 from announcements where title = 'Culto de visitantes') then raise exception 'FALHOU: pastor não apagou o próprio aviso'; end if; end $$;

-- 10) histórico registra o envio; lista de destinatários e tokens ficam protegidos
do $$ begin
  if not exists (select 1 from admin_log where action = 'enviou o aviso') then raise exception 'FALHOU: envio fora do histórico'; end if;
  if not exists (select 1 from admin_log where action = 'liberou avisos para') then raise exception 'FALHOU: liberação fora do histórico'; end if;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
select save_push_token('ExponentPushToken[teste-mara-123]', 'ios');
do $$ begin
  if exists (select 1 from push_tokens) then raise exception 'FALHOU: tokens legíveis pelo app'; end if;
  begin perform announcement_recipients(null, null, 'all', null); raise exception 'FALHOU: lista de destinatários exposta';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
reset role;
do $$ begin if (select count(*) from push_tokens) <> 1 then raise exception 'FALHOU: token não salvo'; end if; end $$;

select 'TESTES DE AVISOS PASSARAM' as resultado;
