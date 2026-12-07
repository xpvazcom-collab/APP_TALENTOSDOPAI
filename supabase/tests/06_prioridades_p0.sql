-- Testes da versão 2026-12.3 (prioridades P0):
-- registros de acesso, sinal de idade, denúncias com protocolo e evidência, contestação e contatos com limite.
-- Rode depois de 01 a 05 (comunidade A; Silvano = administrador geral).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
select public.apply_column_privileges();
revoke all on public.access_logs from authenticated, anon;
create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claims', '{"aal":"aal2"}', false); end $$;

select pg_temp.como('');
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000a601', '5562900000401'),   -- Paula, profissional
  ('00000000-0000-0000-0000-00000000a602', '5562900000402'),   -- Marcos, membro
  ('00000000-0000-0000-0000-00000000a603', '5562900000403');   -- Lia, membro que o celular diz ter menos de 18
insert into members (user_id, church_id, full_name, status, role) values
  ('00000000-0000-0000-0000-00000000a601', '10000000-0000-0000-0000-00000000000a', 'Paula Profissional', 'approved', 'member'),
  ('00000000-0000-0000-0000-00000000a602', '10000000-0000-0000-0000-00000000000a', 'Marcos Membro', 'approved', 'member'),
  ('00000000-0000-0000-0000-00000000a603', '10000000-0000-0000-0000-00000000000a', 'Lia Jovem', 'approved', 'member');
insert into professionals (user_id, church_id, display_name, profession, category, whatsapp, email, consent, status)
values ('00000000-0000-0000-0000-00000000a601', '10000000-0000-0000-0000-00000000000a', 'Paula', 'Eletricista', 'construcao',
        '62900000401', 'paula@x.com', true, 'published');

set role authenticated;

-- ===== 1) Registros de acesso =====
select pg_temp.como('00000000-0000-0000-0000-00000000a602');
select set_config('request.headers', '{"x-forwarded-for":"200.1.2.3, 10.0.0.1","user-agent":"TalentosDoPai/1.0"}', false);
select log_access('abertura');
select log_access('retorno');          -- mesmo IP e sessão em menos de 5 min: não duplica
select set_config('request.headers', '{"x-forwarded-for":"177.9.8.7"}', false);
select log_access('retorno');          -- IP mudou: registra
do $$ begin
  begin perform 1 from access_logs; raise exception 'FALHOU: membro leu registros de acesso';
  exception when insufficient_privilege then null; end;
  begin perform admin_access_logs(auth.uid(), 'quero ver meus dados'); raise exception 'FALHOU: membro consultou registros';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;

select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
do $$ begin
  begin perform admin_access_logs('00000000-0000-0000-0000-00000000a602', 'curto'); raise exception 'FALHOU: consulta sem motivo';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  if (select count(*) from admin_access_logs('00000000-0000-0000-0000-00000000a602', 'Ofício da Delegacia 123/2026')) <> 2 then
    raise exception 'FALHOU: registros de acesso (esperado 2: um por IP)';
  end if;
  if (select ip from admin_access_logs('00000000-0000-0000-0000-00000000a602', 'Ofício da Delegacia 123/2026') order by created_at limit 1) <> '200.1.2.3' then
    raise exception 'FALHOU: IP real (primeiro do x-forwarded-for) não gravado';
  end if;
  if not exists (select 1 from admin_log where action = 'consultou os registros de acesso de') then
    raise exception 'FALHOU: consulta aos registros não ficou no histórico';
  end if;
  perform set_access_hold('00000000-0000-0000-0000-00000000a602', true, 'Processo 0001234-56.2026.8.09.0051');
end $$;

reset role; select pg_temp.como('');
-- ninguém apaga ou altera fora da limpeza
do $$ begin
  begin delete from access_logs; raise exception 'FALHOU: registro de acesso apagado';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
-- limpeza dos 6 meses respeita a preservação legal
select set_config('app.registros_manutencao', '1', false);
update access_logs set created_at = now() - interval '7 months';
insert into access_logs (user_id, ip_raw, event, created_at) values ('00000000-0000-0000-0000-00000000a601', '1.1.1.1', 'uso', now() - interval '7 months');
select set_config('app.registros_manutencao', '', false);
do $$ begin
  if purge_access_logs() < 1 then raise exception 'FALHOU: limpeza dos 6 meses não apagou'; end if;
  if exists (select 1 from access_logs where not legal_hold and created_at < now() - interval '6 months') then
    raise exception 'FALHOU: limpeza dos 6 meses deixou registros vencidos';
  end if;
  if (select count(*) from access_logs where legal_hold) <> 2 then raise exception 'FALHOU: preservação legal apagada'; end if;
end $$;
set role authenticated;

-- ===== 2) Sinal de idade =====
select pg_temp.como('00000000-0000-0000-0000-00000000a602');
select record_age_check('adult', 'apple:confirmed');
select record_age_check('unknown', 'apple:sem-resposta');   -- não rebaixa um adulto confirmado
select pg_temp.como('00000000-0000-0000-0000-00000000a603');
select record_age_check('minor', 'google:TIER_A');
reset role; select pg_temp.como('');
do $$ begin
  if (select age_status from members where full_name = 'Marcos Membro') <> 'adult' then raise exception 'FALHOU: sinal de adulto'; end if;
  if (select status from members where full_name = 'Lia Jovem') <> 'suspended' then raise exception 'FALHOU: menor de 18 não foi suspensa'; end if;
  if not exists (select 1 from admin_log where action like 'suspendeu (menor%') then raise exception 'FALHOU: suspensão por idade sem histórico'; end if;
end $$;
set role authenticated;

-- ===== 3) Contatos só pela função =====
select pg_temp.como('00000000-0000-0000-0000-00000000a602');
do $$ begin
  begin perform whatsapp from professionals; raise exception 'FALHOU: WhatsApp lido direto da tabela';
  exception when insufficient_privilege then null; end;
  if (professional_contacts((select id from professionals where display_name = 'Paula')) ->> 'whatsapp') <> '62900000401' then
    raise exception 'FALHOU: contato pela função';
  end if;
end $$;
-- limite: 60 perfis diferentes por hora
reset role; select pg_temp.como('');
insert into profile_events (professional_id, viewer_id, kind)
select gen_random_uuid(), '00000000-0000-0000-0000-00000000a602', 'reveal' from generate_series(1, 0);  -- (sem efeito: FK)
alter table profile_events disable trigger all;
alter table profile_events drop constraint if exists profile_events_professional_id_fkey;
insert into profile_events (professional_id, viewer_id, kind)
select gen_random_uuid(), '00000000-0000-0000-0000-00000000a602', 'reveal' from generate_series(1, 60);
set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000a602');
do $$ begin
  -- perfil já aberto nesta hora continua abrindo; perfil novo é barrado
  begin
    delete from profile_events where false;
    perform professional_contacts((select id from professionals where display_name = 'Elias'));
    raise exception 'FALHOU: limite de perfis por hora';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  if professional_contacts((select id from professionals where display_name = 'Paula')) is null then
    raise exception 'FALHOU: perfil já aberto foi barrado';
  end if;
end $$;
reset role; select pg_temp.como('');
delete from profile_events where professional_id not in (select id from professionals);
alter table profile_events add constraint profile_events_professional_id_fkey foreign key (professional_id) references professionals(id) on delete cascade;
alter table profile_events enable trigger all;
set role authenticated;

-- ===== 4) Denúncias =====
select pg_temp.como('00000000-0000-0000-0000-00000000a602');
do $$ declare r json; begin
  begin insert into reports (reporter_id, professional_id, reason) values (auth.uid(), (select id from professionals where display_name = 'Paula'), 'x');
    raise exception 'FALHOU: denúncia sem protocolo (insert direto)';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  r := submit_report((select id from professionals where display_name = 'Paula'), 'conteudo_intimo', 'Foto íntima de terceira pessoa no banner');
  if r ->> 'protocol' not like 'DEN-____-%' then raise exception 'FALHOU: protocolo'; end if;
  if r ->> 'severity' <> 'critica' or (r ->> 'hidden')::boolean is not true then raise exception 'FALHOU: denúncia grave não ocultou'; end if;
end $$;
reset role; select pg_temp.como('');
do $$ begin
  if (select status from professionals where display_name = 'Paula') <> 'hidden' then raise exception 'FALHOU: perfil não ficou oculto'; end if;
  if (select evidence ->> 'whatsapp' from reports where category = 'conteudo_intimo') <> '62900000401' then raise exception 'FALHOU: evidência não preservada'; end if;
end $$;
set role authenticated;

-- membro comum não decide; administrador decide com motivo e desfaz a ocultação se improcedente
select pg_temp.como('00000000-0000-0000-0000-00000000a602');
do $$ begin
  begin perform decide_report((select id from reports where category = 'conteudo_intimo'), 'dismiss', 'x'); raise exception 'FALHOU: membro decidiu denúncia';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
do $$ begin
  begin perform decide_report((select id from reports where category = 'conteudo_intimo'), 'dismiss_fraud', ''); raise exception 'FALHOU: decisão sem motivo';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  perform decide_report((select id from reports where category = 'conteudo_intimo'), 'dismiss_fraud', 'Banner é do próprio profissional; denúncia falsa');
  if (select status from professionals where display_name = 'Paula') <> 'published' then raise exception 'FALHOU: improcedente não republicou'; end if;
  if (select count(*) from report_actions where report_id = (select id from reports where category = 'conteudo_intimo')) < 3 then
    raise exception 'FALHOU: histórico da denúncia';
  end if;
  if (report_history((select id from professionals where display_name = 'Paula')) ->> 'falsas')::int <> 1 then raise exception 'FALHOU: reincidência'; end if;
end $$;

-- quem já fez 2 denúncias falsas não oculta mais nada automaticamente
reset role; select pg_temp.como('');
update reports set fraudulent = true where reporter_id = '00000000-0000-0000-0000-00000000a602';
insert into reports (reporter_id, reason, category, fraudulent, protocol) values ('00000000-0000-0000-0000-00000000a602', 'x', 'outro', true, 'DEN-TESTE-1');
set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000a602');
do $$ declare r json; begin
  r := submit_report((select id from professionals where display_name = 'Paula'), 'menor', 'teste');
  if (r ->> 'hidden')::boolean then raise exception 'FALHOU: denunciante com histórico de denúncias falsas ocultou perfil'; end if;
end $$;

-- denúncia de quem não tem conta (site)
reset role; select pg_temp.como(''); set role anon;
select set_config('request.headers', '{"x-forwarded-for":"189.5.5.5"}', false);
do $$ declare r json; begin
  r := public_report('Maria', 'maria@x.com', 'conteudo_intimo', 'Minha foto foi publicada sem autorização no app', 'perfil Paula');
  if r ->> 'protocol' is null then raise exception 'FALHOU: denúncia pública'; end if;
  begin perform public_report('X', '', 'golpe', 'descrição suficiente'); raise exception 'FALHOU: denúncia pública sem contato';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
reset role;

-- ===== 5) Contestação com revisão humana =====
set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000a601');
select submit_appeal('texto_recusado', 'A palavra barrada é o nome da minha rua', null, 'Rua Pau Brasil');
select pg_temp.como('00000000-0000-0000-0000-00000000a602');
do $$ begin
  if exists (select 1 from appeals) then raise exception 'FALHOU: membro vê contestação de outra pessoa'; end if;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
do $$ begin
  perform decide_appeal((select id from appeals limit 1), true, 'Nome de rua liberado; pode salvar de novo.');
  if (select status from appeals limit 1) <> 'accepted' then raise exception 'FALHOU: contestação decidida'; end if;
end $$;

-- ===== 6) Aceite eletrônico com histórico =====
select pg_temp.como('00000000-0000-0000-0000-00000000a602');
do $$ begin
  begin perform accept_legal('2026-12.3', '2026-12.3', 'a', 'b', false, false); raise exception 'FALHOU: aceite sem declarar idade';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  perform accept_legal('2026-12.3', '2026-12.3', repeat('a', 64), repeat('b', 64), true, true);
  perform set_marketing(false);
  if (select terms_version from members where user_id = auth.uid()) <> '2026-12.3' then raise exception 'FALHOU: versão aceita'; end if;
  if (select count(*) from legal_acceptances where user_id = auth.uid()) <> 1 then raise exception 'FALHOU: histórico do aceite'; end if;
  if (select count(*) from consent_events where user_id = auth.uid()) <> 2 then raise exception 'FALHOU: consentimento e revogação'; end if;
  begin delete from legal_acceptances; exception when others then null; end;
  if (select count(*) from legal_acceptances where user_id = auth.uid()) <> 1 then raise exception 'FALHOU: aceite apagado'; end if;
end $$;

reset role; select pg_temp.como('');
do $$ begin
  begin update legal_acceptances set terms_version = 'x'; raise exception 'FALHOU: aceite alterado';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
-- ===== 7) Publicidade por profissão =====
set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000a601');
update professionals set category = 'juridico', discount_pct = 10 where user_id = auth.uid();
do $$ begin
  if (select discount_pct from professionals where user_id = auth.uid()) <> 0 then raise exception 'FALHOU: desconto aceito na advocacia'; end if;
  begin perform set_ad_rule('juridico', 'allow_discount', true); raise exception 'FALHOU: membro alterou regra de publicidade';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
select set_ad_rule('saude', 'allow_before_after', false);
do $$ begin
  if (select allow_before_after from ad_rules where category = 'saude') then raise exception 'FALHOU: regra não gravada'; end if;
end $$;
reset role; select pg_temp.como('');
-- ===== 8) Liberação automática e avisos do robô =====
select pg_temp.como('');
reset role;
update platform_settings set auto_approve = true;
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-00000000a604', '5562900000404'), ('00000000-0000-0000-0000-00000000a605', '5562900000405');
set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000a604');
select join_platform('Rita Nova');
select record_age_check('adult', 'apple:confirmed');
select pg_temp.como('00000000-0000-0000-0000-00000000a605');
select join_platform('Tadeu Novo');
select record_age_check('unknown', 'apple:sem-sinal');
reset role; select pg_temp.como('');
do $$ begin
  if (select status from members where full_name = 'Rita Nova') <> 'approved' then raise exception 'FALHOU: maioridade confirmada não liberou a entrada'; end if;
  if (select status from members where full_name = 'Tadeu Novo') <> 'pending' then raise exception 'FALHOU: sem sinal de idade deveria esperar o administrador'; end if;
end $$;
set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000a604');
insert into professionals (display_name, profession, category, whatsapp, email, consent, status)
values ('Rita', 'Costureira', 'moda', '62900000404', 'rita@x.com', true, 'pending');
do $$ begin
  if (select status from professionals where user_id = auth.uid()) <> 'published' then raise exception 'FALHOU: perfil limpo não foi publicado pelo robô'; end if;
end $$;
update professionals set description = 'Conserto de chupeta de bebê e roupas' where user_id = auth.uid();
do $$ begin
  if (select status from professionals where user_id = auth.uid()) <> 'pending' then raise exception 'FALHOU: texto marcado pelo robô foi publicado'; end if;
  if not exists (select 1 from robot_notices where user_id = auth.uid() and kind = 'perfil' and email = 'rita@x.com') then
    raise exception 'FALHOU: aviso por e-mail não foi gerado';
  end if;
end $$;
reset role; select pg_temp.como('');
select 'TESTES DAS PRIORIDADES P0 PASSARAM' as resultado;
