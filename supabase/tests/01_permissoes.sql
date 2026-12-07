-- Testes de permissão. Cada bloco "como" troca o usuário logado.
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
select public.apply_column_privileges();

-- dados base (como dono do banco)
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000000a', '5562900000001'),  -- Ana, membro igreja A
  ('00000000-0000-0000-0000-00000000000b', '5562900000002'),  -- Bruno, admin igreja A
  ('00000000-0000-0000-0000-00000000000c', '5562900000003'),  -- Carla, membro igreja B
  ('00000000-0000-0000-0000-00000000000d', '5562900000004');  -- Davi, pendente igreja A
insert into churches (id, name, code) values
  ('10000000-0000-0000-0000-00000000000a', 'Igreja A', 'IGREJAA'),
  ('10000000-0000-0000-0000-00000000000b', 'Igreja B', 'IGREJAB');

create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, false);
  perform set_config('request.jwt.claims', '{"aal":"aal2"}', false);  -- administradores com segundo fator
end $$;

-- testes 01 a 05: modo de aprovação manual (a liberação automática pelo robô é testada no 06)
update platform_settings set auto_approve = false;
set role authenticated;

-- 1) entrar na igreja pelo código
select pg_temp.como('00000000-0000-0000-0000-00000000000a'); select join_church('igrejaa', 'Ana Lima');
select pg_temp.como('00000000-0000-0000-0000-00000000000b'); select join_church('IGREJAA', 'Bruno Admin');
select pg_temp.como('00000000-0000-0000-0000-00000000000c'); select join_church('IGREJAB', 'Carla Souza');
select pg_temp.como('00000000-0000-0000-0000-00000000000d'); select join_church('IGREJAA', 'Davi Novo');
do $$ begin
  begin perform join_church('XXXX', 'Ninguem'); raise exception 'FALHOU: código inválido aceito';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;

-- 2) membro não consegue se aprovar sozinho
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update members set status = 'approved', role = 'super_admin' where user_id = auth.uid();
do $$ begin
  if (select status from members where user_id = auth.uid()) is distinct from 'pending' then raise exception 'FALHOU: membro se autoaprovou'; end if;
  if (select role from members where user_id = auth.uid()) is distinct from 'member' then raise exception 'FALHOU: membro virou admin'; end if;
end $$;

-- promover Bruno a admin e aprovar Ana, Carla (como dono do banco)
reset role;
select pg_temp.como('');
update members set role = 'assistant', status = 'approved', perm_approve = true, perm_moderate = true, perm_feedback = true where full_name = 'Bruno Admin';
update members set status = 'approved' where full_name = 'Carla Souza';
set role authenticated;

-- 3) admin aprova membro da própria igreja
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
update members set status = 'approved' where full_name = 'Ana Lima';
do $$ begin
  if (select status from members where full_name = 'Ana Lima') is distinct from 'approved' then raise exception 'FALHOU: admin não aprovou'; end if;
  if exists (select 1 from members where full_name = 'Carla Souza') then raise exception 'FALHOU: admin vê membro de outra igreja'; end if;
end $$;

-- 4) Ana cria perfil; tenta se publicar sozinha -> fica em análise
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into professionals (user_id, display_name, profession, category, activities, whatsapp, email, consent, status, banner_paths)
values (auth.uid(), 'Ana Lima', 'Arquiteta', 'construcao', array['Projetos','Interiores'], '62900000001', 'ana@ex.com', true, 'published',
        array['x/b1.jpg','x/b2.jpg','x/b3.jpg']);
do $$ begin
  if (select status from professionals where user_id = auth.uid()) is distinct from 'pending' then raise exception 'FALHOU: perfil se autopublicou'; end if;
end $$;

-- 5) limite de 3 banners
do $$ begin
  begin
    update professionals set banner_paths = array['1','2','3','4'] where user_id = auth.uid();
    raise exception 'FALHOU: aceitou 4 banners';
  exception when check_violation then null; end;
end $$;

-- 6) sem consentimento não salva
do $$ begin
  begin
    update professionals set consent = false where user_id = auth.uid();
    raise exception 'FALHOU: aceitou sem consentimento';
  exception when check_violation then null; end;
end $$;

-- 7) Carla (outra igreja) não vê o perfil; Davi (pendente) também não
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
update professionals set status = 'published' where display_name = 'Ana Lima';
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin if exists (select 1 from professionals) then raise exception 'FALHOU: outra igreja vê perfil'; end if; end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
do $$ begin if exists (select 1 from professionals) then raise exception 'FALHOU: pendente vê perfil'; end if; end $$;

-- 8) Bruno (aprovado, mesma igreja) vê; favorita; denuncia
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin if not exists (select 1 from professionals where status = 'published') then raise exception 'FALHOU: membro aprovado não vê perfil'; end if; end $$;
insert into favorites (user_id, professional_id) select auth.uid(), id from professionals limit 1;
select submit_report((select id from professionals limit 1), 'ofensa', 'Teste');
do $$ begin if (select count(*) from reports) <> 1 then raise exception 'FALHOU: admin não vê denúncia'; end if; end $$;

-- 9) Ana edita o perfil -> volta para análise
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update professionals set profession = 'Arquiteta e urbanista' where user_id = auth.uid();
do $$ begin if (select status from professionals where user_id = auth.uid()) is distinct from 'pending' then raise exception 'FALHOU: edição não voltou para análise'; end if; end $$;
do $$ begin if exists (select 1 from reports) then raise exception 'FALHOU: membro comum vê denúncias'; end if; end $$;

-- 10) excluir conta apaga tudo em cascata
reset role;
select pg_temp.como('');
grant delete on auth.users to authenticated;
set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
-- membro não apaga a conta sozinho: pede, e a liderança atende (prazo de 15 dias)
do $$ begin
  begin perform delete_my_account(); raise exception 'FALHOU: membro apagou a conta sozinho';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
select request_account_deletion('Não uso mais o app');
do $$ begin
  if (select due_at::date from removal_requests where member_id = auth.uid()) <> (now() + interval '15 days')::date then raise exception 'FALHOU: prazo de 15 dias'; end if;
end $$;
-- presidente não exclui; o administrador geral atende (aqui, pelo SQL Editor do dono do banco)
reset role; select pg_temp.como('');
select decide_removal((select id from removal_requests where kind = 'exclusao_conta'), true, 'Atendido');
set role authenticated;
reset role;
select pg_temp.como('');
do $$ begin
  if exists (select 1 from members where full_name = 'Ana Lima') then raise exception 'FALHOU: membro não apagado'; end if;
  if exists (select 1 from professionals where display_name = 'Ana Lima') then raise exception 'FALHOU: perfil não apagado'; end if;
  if exists (select 1 from favorites) then raise exception 'FALHOU: favoritos não apagados'; end if;
end $$;

select 'TODOS OS TESTES PASSARAM' as resultado;
