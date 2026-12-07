-- Testes de convites e convidados. Rode depois de 01_permissoes.sql (usa as igrejas criadas lá).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
select public.apply_column_privileges();
create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claims', '{"aal":"aal2"}', false); end $$;

select pg_temp.como('');
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-0000000000e1', '5562900000011'),  -- Elias, membro igreja A
  ('00000000-0000-0000-0000-0000000000f1', '5562900000012'),  -- Fábio, convidado
  ('00000000-0000-0000-0000-0000000000f2', '5562900000013');  -- Gil, tenta reusar convite
insert into members (user_id, church_id, full_name, status) values
  ('00000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-00000000000a', 'Elias Membro', 'approved');
-- dois profissionais publicados: um aparece para convidados, outro não
insert into professionals (user_id, church_id, display_name, profession, category, whatsapp, email, consent, status, visible_to_guests)
values ('00000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-00000000000a', 'Elias', 'Pintor', 'servicos', '62900000011', 'e@x.com', true, 'published', true),
       ('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000a', 'Bruno', 'Contador', 'financas', '62900000002', 'b@x.com', true, 'published', false);

set role authenticated;

-- 1) membro cria convite
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
create temp table c as select create_invite('Fábio do trabalho') as code;

-- 2) convidado entra com o código e fica pendente, marcado como convidado
select pg_temp.como('00000000-0000-0000-0000-0000000000f1');
select join_by_invite((select code from c), 'Fábio Silva');
do $$ begin
  if (select kind from members where user_id = auth.uid()) is distinct from 'guest' then raise exception 'FALHOU: não virou convidado'; end if;
  if (select status from members where user_id = auth.uid()) is distinct from 'pending' then raise exception 'FALHOU: convidado entrou sem aprovação'; end if;
  if exists (select 1 from professionals) then raise exception 'FALHOU: convidado pendente vê perfis'; end if;
end $$;

-- 3) convite não pode ser reusado por outra pessoa
select pg_temp.como('00000000-0000-0000-0000-0000000000f2');
do $$ begin
  begin perform join_by_invite((select code from c), 'Gil'); raise exception 'FALHOU: convite reusado';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;

-- 4) auxiliar aprova; o convidado vê todos os perfis publicados (o aceite agora vale para todos os usuários)
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  if (select invited_by from members where full_name = 'Fábio Silva') is distinct from '00000000-0000-0000-0000-0000000000e1'::uuid then
    raise exception 'FALHOU: admin não vê quem convidou'; end if;
end $$;
update members set status = 'approved' where full_name = 'Fábio Silva';
select pg_temp.como('00000000-0000-0000-0000-0000000000f1');
do $$ begin
  if (select count(*) from professionals) <> 2 then raise exception 'FALHOU: convidado viu % perfis (esperado 2)', (select count(*) from professionals); end if;
end $$;

-- 5) convidado não publica perfil, não convida e não vira membro sozinho
do $$ begin
  begin
    insert into professionals (user_id, display_name, profession, category, whatsapp, email, consent)
    values (auth.uid(), 'Fábio', 'Mecânico', 'automotivo', '62900000012', 'f@x.com', true);
    raise exception 'FALHOU: convidado publicou perfil';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  begin perform create_invite('x'); raise exception 'FALHOU: convidado criou convite';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
update members set kind = 'member' where user_id = auth.uid();
do $$ begin if (select kind from members where user_id = auth.uid()) <> 'guest' then raise exception 'FALHOU: convidado virou membro sozinho'; end if; end $$;

-- 6) boas-vindas e quem convidou aparecem para o convidado
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select set_welcome_message('Seja bem-vindo! Cultos aos domingos às 18h.');
select pg_temp.como('00000000-0000-0000-0000-0000000000f1');
do $$ declare j json := my_church_info(); begin
  if j->>'inviter_name' is distinct from 'Elias Membro' then raise exception 'FALHOU: quem convidou = %', j->>'inviter_name'; end if;
  if j->>'welcome_message' not like 'Seja bem-vindo%' then raise exception 'FALHOU: boas-vindas'; end if;
end $$;

-- 7) membro cancela convite em aberto; convite cancelado não funciona
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
create temp table c2 as select create_invite(null) as code;
select revoke_invite((select id from invites where code = (select code from c2)));
select pg_temp.como('00000000-0000-0000-0000-0000000000f2');
do $$ begin
  begin perform join_by_invite((select code from c2), 'Gil'); raise exception 'FALHOU: convite cancelado aceito';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;

-- 8) admin torna o convidado membro (ex.: decidiu fazer parte da igreja)
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
update members set kind = 'member' where full_name = 'Fábio Silva';
do $$ begin if (select kind from members where full_name = 'Fábio Silva') <> 'member' then raise exception 'FALHOU: admin não promoveu'; end if; end $$;

reset role;
select 'TESTES DE CONVIDADOS PASSARAM' as resultado;

-- ===== Congregações =====
set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');  -- Bruno, admin igreja A
insert into congregations (church_id, name, is_main, pastor_name, address, instagram, service_times)
values ('10000000-0000-0000-0000-00000000000a', 'Sede', true, 'Pr. João', 'Av. Central, 100', 'igrejaa', 'Domingo 18h'),
       ('10000000-0000-0000-0000-00000000000a', 'Congregação Norte', false, 'Pr. Pedro', 'Rua 2, 50', null, 'Quarta 19h30');

-- 9) antes de entrar, a pessoa vê só os nomes das congregações do código
reset role; select pg_temp.como(''); insert into auth.users (id, phone) values ('00000000-0000-0000-0000-0000000000a9', '5562900000099'); set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
do $$ begin
  if (select count(*) from congregations_for_code('IGREJAA')) <> 2 then raise exception 'FALHOU: lista de congregações pelo código'; end if;
  if exists (select 1 from congregations) then raise exception 'FALHOU: quem não é membro leu a tabela de congregações'; end if;
end $$;
select join_church('IGREJAA', 'Irene Nova', (select id from congregations_for_code('IGREJAA') where name = 'Congregação Norte'));
do $$ begin
  if (my_church_info()->>'congregation_name') is distinct from 'Congregação Norte' then
    raise exception 'FALHOU: congregação não gravada na entrada'; end if;
end $$;

-- 10) convidado aprovado vê as congregações (para conhecer a igreja), mas não edita
select pg_temp.como('00000000-0000-0000-0000-0000000000f1');
do $$ begin
  if (select count(*) from congregations) <> 2 then raise exception 'FALHOU: convidado não vê congregações'; end if;
end $$;
update congregations set pastor_name = 'hacker';
do $$ begin if exists (select 1 from congregations where pastor_name = 'hacker') then raise exception 'FALHOU: não-admin editou congregação'; end if; end $$;

-- 11) membro troca de congregação e o perfil acompanha
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select set_my_congregation((select id from congregations where name = 'Sede'));
do $$ begin
  if (select g.name from professionals p join congregations g on g.id = p.congregation_id where p.user_id = auth.uid()) is distinct from 'Sede' then
    raise exception 'FALHOU: perfil não acompanhou a congregação'; end if;
end $$;

reset role;
select 'TESTES DE CONGREGAÇÕES PASSARAM' as resultado;
