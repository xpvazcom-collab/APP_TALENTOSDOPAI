-- Testes de avaliações, "fale com a liderança" e mensagens prontas. Rode depois de 01 a 04 (usa a Igreja C do 04).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
select public.apply_column_privileges();
create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claims', '{"aal":"aal2"}', false); end $$;

-- Mara (c1) tem perfil publicado na Igreja C; Nilo (c2) membro; Olga (c3) convidada; Carla (igreja B); Paulo (c0) pastor C
set role authenticated;

-- 1) membro avalia; médias aparecem no perfil e o perfil continua publicado
select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
insert into reviews (professional_id, user_id, service, quality, comment)
values ((select id from professionals where display_name = 'Mara'), auth.uid(), 5, 4, 'Muito atenciosa.');
do $$ begin
  if (select rating_count from professionals where display_name = 'Mara') <> 1 then raise exception 'FALHOU: contagem'; end if;
  if (select rating_avg from professionals where display_name = 'Mara') <> 4.5 then raise exception 'FALHOU: média %', (select rating_avg from professionals where display_name = 'Mara'); end if;
  if (select status from professionals where display_name = 'Mara') <> 'published' then raise exception 'FALHOU: avaliação tirou o perfil do ar'; end if;
end $$;

-- 2) não avalia duas vezes; muda a própria nota
do $$ begin
  begin insert into reviews (professional_id, user_id, service, quality) values ((select id from professionals where display_name = 'Mara'), auth.uid(), 1, 1);
    raise exception 'FALHOU: avaliou duas vezes';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
update reviews set service = 3, quality = 3 where user_id = auth.uid();
do $$ begin if (select rating_avg from professionals where display_name = 'Mara') <> 3 then raise exception 'FALHOU: média não atualizou'; end if; end $$;

-- 3) a profissional não se avalia nem mexe nas próprias médias
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  begin insert into reviews (professional_id, user_id, service, quality) values ((select id from professionals where display_name = 'Mara'), auth.uid(), 5, 5);
    raise exception 'FALHOU: autoavaliação';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
update professionals set rating_avg = 5, rating_count = 99 where user_id = auth.uid();
do $$ begin
  if (select rating_count from professionals where display_name = 'Mara') <> 1 then raise exception 'FALHOU: profissional alterou as próprias estrelas'; end if;
end $$;
-- e não altera a nota de outra pessoa
update reviews set service = 5, quality = 5;
do $$ begin if (select rating_avg from professionals where display_name = 'Mara') <> 3 then raise exception 'FALHOU: profissional mudou nota alheia'; end if; end $$;

-- 4) de outra igreja não avalia nem vê
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  begin insert into reviews (professional_id, user_id, service, quality) values ((select id from professionals where display_name = 'Mara'), auth.uid(), 1, 1);
    raise exception 'FALHOU: outra igreja avaliou';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  if exists (select 1 from reviews) then raise exception 'FALHOU: outra igreja viu avaliações'; end if;
end $$;

-- 5) pastor oculta uma avaliação ofensiva; média recalcula sem ela; quem escreveu não reexibe
select pg_temp.como('00000000-0000-0000-0000-0000000000c0');
update reviews set hidden = true, service = 5 where user_id = '00000000-0000-0000-0000-0000000000c2';
do $$ begin
  if (select service from reviews where user_id = '00000000-0000-0000-0000-0000000000c2') <> 3 then raise exception 'FALHOU: pastor mudou a nota'; end if;
  if (select rating_count from professionals where display_name = 'Mara') <> 0 then raise exception 'FALHOU: oculta contou na média'; end if;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
update reviews set hidden = false where user_id = auth.uid();
select pg_temp.como('00000000-0000-0000-0000-0000000000c0');
do $$ begin if not (select hidden from reviews where user_id = '00000000-0000-0000-0000-0000000000c2') then raise exception 'FALHOU: autor reexibiu'; end if; end $$;

-- 6) fale com a liderança: membro envia; pastor da igreja vê e responde; outra igreja não vê
select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
select send_feedback('Podiam colocar a categoria de piscineiro?', 'sugestao', 'church');
select send_feedback('O app travou ao enviar a foto.', 'problema', 'platform');
select pg_temp.como('00000000-0000-0000-0000-0000000000c0');
do $$ begin
  if (select count(*) from feedback) <> 1 then raise exception 'FALHOU: pastor deveria ver só a mensagem para a igreja (viu %)', (select count(*) from feedback); end if;
  begin perform reply_feedback((select id from feedback where target = 'platform' limit 1), 'oi'); raise exception 'FALHOU: pastor respondeu mensagem da plataforma';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
select reply_feedback((select id from feedback limit 1), 'Boa ideia! Já pedimos para incluir.');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');  -- Bruno, pastor da igreja A
do $$ begin if exists (select 1 from feedback) then raise exception 'FALHOU: pastor de outra igreja viu mensagens'; end if; end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
do $$ begin
  if (select count(*) from feedback where reply is not null and not reply_seen) <> 1 then raise exception 'FALHOU: resposta não chegou'; end if;
end $$;
select mark_feedback_seen();
-- ninguém grava direto
do $$ begin
  begin insert into feedback (church_id, user_id, message) values ('10000000-0000-0000-0000-00000000000c', auth.uid(), 'direto'); raise exception 'FALHOU: gravou direto';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
do $$ begin
  if (select count(*) from feedback) <> 2 then raise exception 'FALHOU: geral deveria ver todas'; end if;
end $$;
select reply_feedback((select id from feedback where target = 'platform'), 'Corrigimos na versão nova. Obrigado!', true);

-- 7) mensagens prontas: só o administrador geral edita; todos aprovados leem
insert into message_templates (key, body) values ('convite', 'Olá {nome_convidado}! Use o código {codigo}: {link_convite}');
select pg_temp.como('00000000-0000-0000-0000-0000000000c0');
do $$ begin
  begin update message_templates set body = 'Pastor mudou o texto do convite';
    if (select body from message_templates where key = 'convite') like 'Pastor%' then raise exception 'FALHOU: pastor editou mensagem pronta'; end if;
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  if not exists (select 1 from message_templates) then raise exception 'FALHOU: pastor não lê as mensagens'; end if;
  if my_church_code() <> 'IGREJAC' then raise exception 'FALHOU: código da igreja'; end if;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c3');  -- convidada não recebe o código da igreja
do $$ begin if my_church_code() is not null then raise exception 'FALHOU: convidada viu o código da igreja'; end if; end $$;

reset role;
select 'TESTES DE AVALIAÇÕES E MENSAGENS PASSARAM' as resultado;

-- ===== Planos de leitura e ofertas =====
\set ON_ERROR_STOP on
set role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
insert into reading_progress (user_id, plan_id, day) values (auth.uid(), 'empreender-7', 1), (auth.uid(), 'empreender-7', 2);
do $$ begin
  begin insert into reading_progress (user_id, plan_id, day) values ('00000000-0000-0000-0000-0000000000c1', 'empreender-7', 1); raise exception 'FALHOU: marcou leitura de outra pessoa';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
select record_offering('oferta_25', 'Pela obra e pelos irmãos', true, 'ios', 'tx-teste-1');
select record_offering('oferta_25', null, false, 'ios', 'tx-teste-1');  -- mesma compra: não duplica
do $$ begin
  if (select count(*) from offerings) <> 1 then raise exception 'FALHOU: oferta duplicada'; end if;
  if (select amount_cents from offerings) <> 2500 then raise exception 'FALHOU: valor da oferta'; end if;
  begin perform record_offering('oferta_999'); raise exception 'FALHOU: aceitou oferta inválida';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
  begin insert into offerings (user_id, product_id, amount_cents) values (auth.uid(), 'oferta_10', 999999); raise exception 'FALHOU: gravou oferta direto';
  exception when others then if sqlerrm like 'FALHOU%' then raise; end if; end;
end $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  if exists (select 1 from offerings) then raise exception 'FALHOU: viu a oferta de outra pessoa'; end if;
  if exists (select 1 from reading_progress) then raise exception 'FALHOU: viu leitura de outra pessoa'; end if;
end $$;
reset role;
select 'TESTES DE LEITURA E OFERTAS PASSARAM' as resultado;
