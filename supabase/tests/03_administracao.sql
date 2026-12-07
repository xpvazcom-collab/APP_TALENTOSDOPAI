-- Testes dos papéis: Administrador geral, Administrador auxiliar (com permissões marcadas), Membro e Convidado.
-- Também testa o robô de moderação (textos e imagens), o celular protegido, a auditoria e o segundo fator.
-- Rode depois de 01 e 02 (comunidade A: Bruno = auxiliar que aprova, modera e responde; Elias = membro com perfil).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
select public.apply_column_privileges();
create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claims', '{"aal":"aal2"}', false); end $$;

select pg_temp.como('');
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-0000000000aa', '5562900000100'),   -- Silvano, administrador geral
  ('00000000-0000-0000-0000-0000000000ab', '5562900000101'),   -- Pedro, pendente
  ('00000000-0000-0000-0000-0000000000d1', '5562900000301'),   -- Dirceu, auxiliar que só aprova
  ('00000000-0000-0000-0000-0000000000d2', '5562900000302'),   -- Saulo, membro
  ('00000000-0000-0000-0000-0000000000d3', '5562900000303'),   -- Gaspar, convidado
  ('00000000-0000-0000-0000-0000000000d4', '5562900000304'),   -- Raquel, membro que vai pedir exclusão
  ('00000000-0000-0000-0000-0000000000d5', '5562900000305'),   -- Giselle, auxiliar que pode excluir
  ('00000000-0000-0000-0000-0000000000d6', '5562900000306');   -- Nova pessoa (entra só com o nome)
update churches set is_default = true where code = 'IGREJAA';
insert into members (user_id, church_id, full_name, status, role, perm_approve, perm_delete) values
  ('00000000-0000-0000-0000-0000000000aa', '10000000-0000-0000-0000-00000000000a', 'Silvano Geral', 'approved', 'super_admin', false, false),
  ('00000000-0000-0000-0000-0000000000ab', '10000000-0000-0000-0000-00000000000a', 'Pedro Pendente', 'pending', 'member', false, false),
  ('00000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-00000000000a', 'Dirceu Auxiliar', 'approved', 'assistant', true, false),
  ('00000000-0000-0000-0000-0000000000d2', '10000000-0000-0000-0000-00000000000a', 'Saulo Membro', 'approved', 'member', false, false),
  ('00000000-0000-0000-0000-0000000000d4', '10000000-0000-0000-0000-00000000000a', 'Raquel Membro', 'approved', 'member', false, false),
  ('00000000-0000-0000-0000-0000000000d5', '10000000-0000-0000-0000-00000000000a', 'Giselle Auxiliar', 'approved', 'assistant', false, true);
update members set phone = '5562900000011' where full_name = 'Elias Membro';

set role authenticated;

-- ===== Entrada só com o nome =====
select pg_temp.como('00000000-0000-0000-0000-0000000000d6');
do $$ begin
  begin perform join_platform('P.u.t.a Silva'); raise exception 'FALHOU: nome com palavrão aceito';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
select join_platform('Nova Pessoa');
select accept_terms('2026-12');
update members set terms_version = 'hack', status = 'approved' where user_id = auth.uid();
do $$ begin
  if (select status from members where user_id = auth.uid()) <> 'pending' then raise exception 'FALHOU: entrou sem aprovação'; end if;
  if (select terms_version from members where user_id = auth.uid()) <> '2026-12' then raise exception 'FALHOU: aceite dos termos'; end if;
end $$;

-- ===== Auxiliar que só aprova (Dirceu) =====
select pg_temp.como('00000000-0000-0000-0000-0000000000d1');
update members set status = 'approved' where full_name = 'Pedro Pendente';
do $$ begin
  if (select status from members where full_name = 'Pedro Pendente') <> 'approved' then raise exception 'FALHOU: auxiliar não aprovou'; end if;
  begin update members set status = 'suspended' where full_name = 'Elias Membro'; raise exception 'FALHOU: auxiliar sem permissão suspendeu';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  begin update members set status = 'suspended' where full_name = 'Giselle Auxiliar'; raise exception 'FALHOU: auxiliar mexeu em outro auxiliar';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  begin update professionals set status = 'hidden' where display_name = 'Elias'; raise exception 'FALHOU: auxiliar sem moderar ocultou perfil';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
delete from members where full_name = 'Elias Membro';
delete from professionals where display_name = 'Elias';
update members set role = 'super_admin' where full_name = 'Elias Membro';
update members set perm_delete = true where user_id = auth.uid();          -- não se dá permissão
do $$ begin
  if not exists (select 1 from members where full_name = 'Elias Membro') then raise exception 'FALHOU: auxiliar sem permissão excluiu'; end if;
  if not exists (select 1 from professionals where display_name = 'Elias') then raise exception 'FALHOU: auxiliar sem permissão excluiu perfil'; end if;
  if (select role from members where full_name = 'Elias Membro') <> 'member' then raise exception 'FALHOU: auxiliar mudou papel'; end if;
  if (select perm_delete from members where user_id = auth.uid()) then raise exception 'FALHOU: auxiliar se deu permissão'; end if;
end $$;
-- celular mascarado e coluna protegida
do $$ begin
  if member_phone((select user_id from members where full_name = 'Elias Membro')) <> '•••• 0011' then
    raise exception 'FALHOU: celular não mascarado (%)', member_phone((select user_id from members where full_name = 'Elias Membro')); end if;
  begin perform phone from members limit 1; raise exception 'FALHOU: leu a coluna do celular direto';
  exception when insufficient_privilege then null; end;
  if exists (select 1 from admin_log) then raise exception 'FALHOU: auxiliar leu a auditoria'; end if;
end $$;
-- pede a remoção, mas não decide
select request_removal((select user_id from members where full_name = 'Elias Membro'), 'Usou os contatos para mandar propaganda');
do $$ begin
  begin perform decide_removal((select id from removal_requests where status = 'pending' limit 1), true); raise exception 'FALHOU: auxiliar sem permissão decidiu pedido';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;

-- ===== Auxiliar que pode excluir (Giselle) =====
select pg_temp.como('00000000-0000-0000-0000-0000000000d5');
select decide_removal((select r.id from removal_requests r join members m on m.user_id = r.member_id where m.full_name = 'Elias Membro' and r.status = 'pending'), true, 'Conversamos e confirmamos');
do $$ begin
  if (select status from members where full_name = 'Elias Membro') <> 'suspended' then raise exception 'FALHOU: remoção não suspendeu'; end if;
  begin update members set status = 'suspended' where full_name = 'Silvano Geral'; raise exception 'FALHOU: auxiliar suspendeu o administrador geral';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
update members set status = 'approved' where full_name = 'Elias Membro';
delete from members where full_name = 'Dirceu Auxiliar';
delete from members where full_name = 'Saulo Membro';
do $$ begin
  if (select status from members where full_name = 'Elias Membro') <> 'approved' then raise exception 'FALHOU: auxiliar com permissão não reativou'; end if;
  if not exists (select 1 from members where full_name = 'Dirceu Auxiliar') then raise exception 'FALHOU: auxiliar excluiu outro auxiliar'; end if;
  if exists (select 1 from members where full_name = 'Saulo Membro') then raise exception 'FALHOU: auxiliar com permissão não excluiu'; end if;
end $$;

-- ===== Membro =====
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');  -- Elias
delete from professionals where user_id = auth.uid();
do $$ begin
  if not exists (select 1 from professionals where display_name = 'Elias') then raise exception 'FALHOU: membro apagou o próprio perfil'; end if;
  begin perform delete_my_account(); raise exception 'FALHOU: membro apagou a conta';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
-- robô de moderação: palavrão e dados pessoais impedem; termo duvidoso manda para revisão
do $$ begin
  begin update professionals set description = 'Atendo qualquer p.u.t.a' where user_id = auth.uid(); raise exception 'FALHOU: palavrão disfarçado passou';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  begin update professionals set description = 'Meu CPF 123.456.789-00' where user_id = auth.uid(); raise exception 'FALHOU: CPF passou';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  begin update professionals set description = 'Cartão 4111 1111 1111 1111' where user_id = auth.uid(); raise exception 'FALHOU: cartão passou';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
update professionals set description = 'Pintor de paredes, pintura residencial e comercial' where user_id = auth.uid();
do $$ begin
  if (select moderation_note from professionals where user_id = auth.uid()) is not null then raise exception 'FALHOU: pintor marcado pelo robô'; end if;
end $$;
update professionals set description = 'Trabalho com pau e madeira' where user_id = auth.uid();
do $$ begin
  if (select moderation_note from professionals where user_id = auth.uid()) is null then raise exception 'FALHOU: termo duvidoso não marcado'; end if;
  if (select status from professionals where user_id = auth.uid()) <> 'pending' then raise exception 'FALHOU: perfil com termo duvidoso seguiu publicado'; end if;
end $$;
-- foto nova entra na fila do robô
update professionals set photo_path = '00000000-0000-0000-0000-0000000000e1/foto.jpg' where user_id = auth.uid();
reset role; select pg_temp.como('');
insert into storage.objects (bucket_id, name) values ('profiles', '00000000-0000-0000-0000-0000000000e1/foto.jpg');
update professionals set status = 'published', description = 'Pintor' where display_name = 'Elias';
grant select on storage.objects to authenticated;
set role authenticated;
do $$ begin
  if (select status from image_reviews where path like '%e1/foto.jpg') <> 'pending' then raise exception 'FALHOU: foto não entrou na fila'; end if;
end $$;
-- Raquel pede exclusão
select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
do $$ begin
  if exists (select 1 from storage.objects where name like '%e1/foto.jpg') then raise exception 'FALHOU: foto aparece antes de liberada'; end if;
end $$;
select log_profile_event((select id from professionals where display_name = 'Elias'));
select log_profile_event((select id from professionals where display_name = 'Elias'), 'contact');
insert into reviews (professional_id, service, quality, comment)
values ((select id from professionals where display_name = 'Elias'), 5, 5, 'Fez um sexo de serviço');
do $$ begin
  if not (select hidden from reviews where user_id = auth.uid()) then raise exception 'FALHOU: avaliação duvidosa ficou visível'; end if;
end $$;
select request_account_deletion(null);

-- ===== Bruno (modera) libera a foto =====
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select decide_image('00000000-0000-0000-0000-0000000000e1/foto.jpg', true);
select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
do $$ begin
  if not exists (select 1 from storage.objects where name like '%e1/foto.jpg') then raise exception 'FALHOU: foto liberada não aparece'; end if;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
do $$ begin
  if (my_profile_stats()->>'views_30d')::int <> 1 or (my_profile_stats()->>'contacts_30d')::int <> 1 then
    raise exception 'FALHOU: relatório de visitas %', my_profile_stats(); end if;
end $$;

-- ===== Administrador geral =====
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
select decide_removal((select id from removal_requests where kind = 'exclusao_conta' and status = 'pending'), true, 'Atendido');
update members set role = 'assistant', perm_moderate = true where full_name = 'Pedro Pendente';
update members set perm_phone = true where full_name = 'Dirceu Auxiliar';
do $$ begin
  if member_phone((select user_id from members where full_name = 'Elias Membro')) <> '5562900000011' then raise exception 'FALHOU: geral não vê celular'; end if;
  if not exists (select 1 from admin_log where action = 'nomeou administrador auxiliar') then raise exception 'FALHOU: nomeação fora da auditoria'; end if;
  if not exists (select 1 from admin_log where action = 'alterou as permissões de') then raise exception 'FALHOU: permissões fora da auditoria'; end if;
  if not exists (select 1 from admin_log where action = 'aprovou a remoção de') then raise exception 'FALHOU: decisão fora da auditoria'; end if;
  if not exists (select 1 from admin_log where action = 'liberou uma imagem de') then raise exception 'FALHOU: imagem fora da auditoria'; end if;
  if not exists (select 1 from admin_log where action = 'excluiu a conta (a pedido) de') then raise exception 'FALHOU: exclusão fora da auditoria'; end if;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000d1');
do $$ begin
  if member_phone((select user_id from members where full_name = 'Elias Membro')) <> '5562900000011' then raise exception 'FALHOU: permissão de celular'; end if;
end $$;
-- auditoria não se apaga nem se altera
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
delete from admin_log;
update admin_log set action = 'x';
do $$ begin
  if not exists (select 1 from admin_log) or exists (select 1 from admin_log where action = 'x') then raise exception 'FALHOU: auditoria foi alterada'; end if;
end $$;

-- ===== Segundo fator =====
-- obrigatório: mesmo com a configuração desligada, sem aal2 não há poder de administração
update platform_settings set require_admin_mfa = false;
do $$ begin
  perform set_config('request.jwt.claims', '', true);
  if is_super_admin() then raise exception 'FALHOU: administrador sem segundo fator manteve os poderes'; end if;
  perform set_config('request.jwt.claims', '{"aal":"aal1"}', true);
  if is_super_admin() then raise exception 'FALHOU: sessão sem segundo fator (aal1) manteve os poderes'; end if;
  perform set_config('request.jwt.claims', '{"aal":"aal2"}', true);
  if not is_super_admin() then raise exception 'FALHOU: segundo fator não reconhecido'; end if;
end $$;

reset role; select pg_temp.como('');
do $$ begin
  if exists (select 1 from members where full_name = 'Raquel Membro') then raise exception 'FALHOU: exclusão da conta não apagou'; end if;
  if (select require_admin_mfa from platform_settings) then raise exception 'FALHOU: configuração do segundo fator'; end if;
end $$;
select 'TESTES DOS PAPÉIS, DO ROBÔ E DA SEGURANÇA PASSARAM' as resultado;
