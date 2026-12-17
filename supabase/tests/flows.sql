-- Prueba de flujos con usuarios de prueba sin contraseña, impersonando su JWT.
-- C = candidato, E = empresa, A = admin. Al final se borran.
reset role;
delete from auth.users where id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333');
create temp table r (ts timestamptz default clock_timestamp(), step text, result text);
grant all on r to authenticated, anon;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-000000000000','11111111-1111-4111-8111-111111111111','authenticated','authenticated','test-candidato@talento-local.test','',now(),'{"provider":"email","providers":["email"]}','{"name":"Cand Test","phone":"04120000001","role":"candidato"}',now(),now()),
 ('00000000-0000-0000-0000-000000000000','22222222-2222-4222-8222-222222222222','authenticated','authenticated','test-empresa@talento-local.test','',now(),'{"provider":"email","providers":["email"]}','{"name":"Emp Test","phone":"04120000002","role":"empresa","company_name":"Empresa Test","rif":"J-00000000-0","city":"Caracas"}',now(),now()),
 ('00000000-0000-0000-0000-000000000000','33333333-3333-4333-8333-333333333333','authenticated','authenticated','test-admin@talento-local.test','',now(),'{"provider":"email","providers":["email"]}','{"name":"Admin Test","phone":"04120000003","role":"candidato"}',now(),now());
update profiles set role = 'admin' where id = '33333333-3333-4333-8333-333333333333';
insert into r(step, result) select '01 alta perfiles (trigger)', string_agg(role || '/' || plan || coalesce('/' || (company->>'name'), ''), ', ' order by role) from profiles where email like 'test-%@talento-local.test';

-- ===== Candidato: completa perfil e intenta subirse el plan =====
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', false);
set role authenticated;
update profiles set profile = '{"city":"Caracas","area":"Tecnología","years":2,"modality":"Remoto","availability":"Inmediata","headline":"Dev"}', plan = 'pro', role = 'admin' where id = auth.uid();
insert into r(step, result) select '02 cand intenta plan=pro/role=admin (debe seguir free/candidato)', plan || '/' || role from profiles where id = auth.uid();
update profiles set ats_scans = 3 where id = auth.uid();
update profiles set ats_scans = 0 where id = auth.uid();
insert into r(step, result) select '02b cand intenta bajar ats_scans 3->0 (debe quedar 3)', ats_scans::text from profiles where id = auth.uid();
insert into r(step, result) select '03 cand ve perfiles (solo el suyo)', count(*)::text from profiles;
reset role;

-- ===== Empresa: publica, segunda vacante bloqueada =====
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', false);
set role authenticated;
insert into vacancies (company_id, title, city, area, modality, description, requirements, questions, featured)
values (auth.uid(), 'Dev Test', 'Caracas', 'Tecnología', 'Remoto', 'Prueba', '{Angular}', '{"¿Disponible?"}', true);
insert into r(step, result) select '04 vacante publicada (nombre/dias/destacada forzada a false)', company_name || ' / ' || round(extract(epoch from expires_at - created_at) / 86400) || 'd / featured=' || featured from vacancies where company_id = auth.uid();
do $$ begin
  insert into vacancies (company_id, title, city, area, description) values (auth.uid(), 'Dev Test 2', 'Caracas', 'Tecnología', 'x');
  insert into r(step, result) values ('05 2da vacante plan Emprendedor (debe fallar)', 'NO FALLÓ');
exception when others then insert into r(step, result) values ('05 2da vacante plan Emprendedor (debe fallar)', 'OK: ' || sqlerrm); end $$;
insert into r(step, result) select '06 empresa ve perfiles de candidatos antes de postular (0)', count(*)::text from profiles where role = 'candidato';
reset role;
insert into r(step, result) select '07 alerta al candidato free (visible en ~24h)', coalesce(string_agg(text || ' / +' || round(extract(epoch from visible_at - at) / 3600) || 'h', '; '), 'NINGUNA') from notifications where user_id = '11111111-1111-4111-8111-111111111111';

-- ===== Candidato: postula, duplicado, límite de 5 =====
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', false);
set role authenticated;
insert into r(step, result) select '08 cand no ve aún la alerta (visible_at futuro)', count(*)::text from notifications;
insert into applications (vacancy_id, candidate_id, answers, status) select id, auth.uid(), '{Sí}', 'entrevista' from vacancies where title = 'Dev Test';
insert into r(step, result) select '09 postulación creada (estado forzado a enviado)', status || ' chat=' || chat_open from applications where candidate_id = auth.uid();
do $$ begin
  insert into applications (vacancy_id, candidate_id) select id, auth.uid() from vacancies where title = 'Dev Test';
  insert into r(step, result) values ('10 postulación duplicada (debe fallar 23505)', 'NO FALLÓ');
exception when others then insert into r(step, result) values ('10 postulación duplicada (debe fallar 23505)', 'OK: ' || sqlstate); end $$;
insert into applications (vacancy_id, candidate_id) select id, auth.uid() from vacancies where company_id is null order by created_at limit 4;
do $$ begin
  insert into applications (vacancy_id, candidate_id) select id, auth.uid() from vacancies where company_id is null order by created_at offset 4 limit 1;
  insert into r(step, result) values ('11 6ta postulación del mes plan free (debe fallar)', 'NO FALLÓ');
exception when others then insert into r(step, result) values ('11 6ta postulación del mes plan free (debe fallar)', 'OK: ' || sqlerrm); end $$;
do $$ begin
  update applications set status = 'finalizado' where candidate_id = auth.uid();
  insert into r(step, result) select '12 cand intenta cambiar su estado (debe quedar enviado)', string_agg(distinct status, ',') from applications where candidate_id = auth.uid();
end $$;
do $$ begin
  insert into messages (application_id, from_id, text) select id, auth.uid(), 'hola' from applications where candidate_id = auth.uid() limit 1;
  insert into r(step, result) values ('13 mensaje con chat cerrado (debe fallar)', 'NO FALLÓ');
exception when others then insert into r(step, result) values ('13 mensaje con chat cerrado (debe fallar)', 'OK: ' || sqlerrm); end $$;
reset role;

-- ===== Tope de visibles (Emprendedor): con visible=0 la empresa no ve la postulación pero sí el total =====
update plans set visible = 0 where key = 'emprendedor';
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', false);
set role authenticated;
insert into r(step, result) select '13a tope visibles=0: empresa ve postulaciones / total rpc (debe 0/1)', (select count(*) from applications)::text || '/' || coalesce((select sum(total) from my_vacancy_totals())::text, '0');
insert into r(step, result) select '13b tope visibles=0: empresa ve perfil candidato (debe 0)', count(*)::text from profiles where role = 'candidato';
reset role;
update plans set visible = 15 where key = 'emprendedor';
insert into r(step, result) select '13c plan desde tabla: precio pro / vacantes pyme', (select price from plans where key='pro')::text || ' / ' || (select vacancies from plans where key='pyme')::text;

-- ===== Empresa: ve postulante, mueve a entrevista, chatea =====
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', false);
set role authenticated;
insert into r(step, result) select '14 empresa ve postulaciones (solo de su vacante: 1)', count(*)::text from applications;
insert into r(step, result) select '15 empresa ve perfil del postulante', count(*)::text from profiles where role = 'candidato';
update applications set status = 'visto' where vacancy_id in (select id from vacancies where company_id = auth.uid());
update applications set status = 'entrevista', feedback = 'Buen perfil' where vacancy_id in (select id from vacancies where company_id = auth.uid());
insert into r(step, result) select '16 estado entrevista (chat abierto, visto)', status || ' chat=' || chat_open || ' seen=' || (seen_at is not null) || ' fb=' || feedback from applications;
insert into messages (application_id, from_id, text) select id, auth.uid(), '¿Puedes el lunes?' from applications;
reset role;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', false);
set role authenticated;
insert into messages (application_id, from_id, text) select a.id, auth.uid(), 'Sí, perfecto' from applications a join vacancies v on v.id = a.vacancy_id where v.title = 'Dev Test';
insert into r(step, result) select '17 chat visible para el candidato', count(*)::text || ' mensajes' from messages;
insert into r(step, result) select '18 notificaciones visibles del candidato', count(*)::text || ': ' || string_agg(text, ' | ' order by at) from notifications;
update notifications set read = true where user_id = auth.uid();
insert into r(step, result) select '19 marcar leídas', count(*) filter (where not read)::text || ' sin leer' from notifications;

-- ===== Pago Pro: candidato reporta, no puede aprobarse solo =====
insert into payments (user_id, plan, months, amount_usd, amount_bs, reference, phone, status) values (auth.uid(), 'pro', 1, 0.01, 1.21, '123456', '04120000001', 'aprobado');
insert into r(step, result) select '20 pago con monto falso 0.01 (debe quedar pendiente usd=2.99 bs=361.79)', status || ' usd=' || amount_usd || ' bs=' || amount_bs from payments where user_id = auth.uid();
update payments set status = 'aprobado' where user_id = auth.uid();
insert into r(step, result) select '21 cand intenta aprobarse el pago (debe seguir pendiente)', status from payments where user_id = auth.uid();
do $$ begin
  insert into payments (user_id, plan, amount_usd, amount_bs, reference, phone) values (auth.uid(), 'corporativo', 1, 1, '1234', '0412');
  insert into r(step, result) values ('22 candidato pide plan de empresa (debe fallar)', 'NO FALLÓ');
exception when others then insert into r(step, result) values ('22 candidato pide plan de empresa (debe fallar)', 'OK: ' || sqlerrm); end $$;
reset role;

-- ===== Admin aprueba =====
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', false);
set role authenticated;
insert into r(step, result) select '23 admin ve pagos pendientes', count(*)::text from payments where status = 'pendiente';
update payments set status = 'aprobado' where user_id = '11111111-1111-4111-8111-111111111111';
insert into r(step, result) select '24 plan del candidato tras aprobar', plan || ' hasta +' || round(extract(epoch from plan_until - now()) / 86400) || 'd' from profiles where id = '11111111-1111-4111-8111-111111111111';
reset role;

-- ===== Moderación =====
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', false);
set role authenticated;
update profiles set company = company || '{"verified": true}' where id = auth.uid();
insert into r(step, result) select '24a empresa intenta verificarse sola (debe false)', (company->>'verified') from profiles where id = auth.uid();
reset role;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', false);
set role authenticated;
update profiles set company = company || '{"verified": true}' where id = '22222222-2222-4222-8222-222222222222';
update vacancies set active = false where title = 'Dev Test';
insert into r(step, result) select '24b admin verifica empresa / desactiva vacante (debe true/false)', (select company->>'verified' from profiles where id = '22222222-2222-4222-8222-222222222222') || '/' || (select active::text from vacancies where title = 'Dev Test');
reset role;

-- ===== CVs del editor: solo el admin =====
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', false);
set role authenticated;
insert into cv_documents (data, created_by) values ('{"personal":{"nombre":"Cliente Test","cargo":"Contadora"}}', '11111111-1111-4111-8111-111111111111'); -- el trigger debe ignorar este autor
update cv_documents set data = jsonb_set(data, '{personal,nombre}', '"Cliente Test 2"') where client_name = 'Cliente Test';
insert into r(step, result) select '24c admin guarda y edita CV (debe Cliente Test 2/Contadora/autor=admin)', client_name || '/' || client_role || '/' || (created_by = auth.uid() and updated_by = auth.uid())::text from cv_documents where client_name like 'Cliente Test%';
insert into cv_files (name, size) values ('PDF Test', 1024);
insert into r(step, result) select '24h admin sube PDF (debe 1/autor=admin)', count(*)::text || '/' || bool_and(created_by = auth.uid())::text from cv_files where name = 'PDF Test';
reset role;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', false);
set role authenticated;
insert into r(step, result) select '24d candidato ve CVs del editor (debe 0)', count(*)::text from cv_documents;
insert into r(step, result) select '24f candidato ve PDFs del editor (debe 0)', count(*)::text from cv_files;
do $$ begin
  insert into cv_files (name) values ('Intruso');
  insert into r(step, result) values ('24g candidato sube PDF al editor (debe fallar)', 'NO FALLÓ');
exception when others then insert into r(step, result) values ('24g candidato sube PDF al editor (debe fallar)', 'OK: ' || sqlerrm); end $$;
do $$ begin
  insert into cv_documents (data) values ('{}');
  insert into r(step, result) values ('24e candidato guarda CV (debe fallar)', 'NO FALLÓ');
exception when others then insert into r(step, result) values ('24e candidato guarda CV (debe fallar)', 'OK: ' || sqlerrm); end $$;
reset role;
delete from cv_documents where client_name like 'Cliente Test%';
delete from cv_files where name = 'PDF Test';

-- ===== Anónimo =====
select set_config('request.jwt.claims', '{"role":"anon"}', false);
set role anon;
insert into r(step, result) select '25 anónimo ve vacantes activas', count(*)::text from vacancies;
do $$ begin
  perform 1 from profiles limit 1;
  insert into r(step, result) values ('26 anónimo lee profiles (debe fallar)', 'NO FALLÓ');
exception when others then insert into r(step, result) values ('26 anónimo lee profiles (debe fallar)', 'OK: ' || sqlerrm); end $$;
insert into r(step, result) select '27 anónimo ve empresas públicas', count(*)::text from public_companies;
reset role;

-- ===== Limpieza =====
delete from auth.users where id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333');
insert into r(step, result) select '28 limpieza (perfiles/vacantes test restantes)', (select count(*) from profiles where email like 'test-%@talento-local.test') || '/' || (select count(*) from vacancies where title like 'Dev Test%');
select string_agg(step || ' => ' || result, ' ## ' order by ts) as resultado from r;
