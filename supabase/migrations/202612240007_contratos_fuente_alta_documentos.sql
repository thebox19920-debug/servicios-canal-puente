-- Canal Puente 2026-12-24: DNI nunca reintroducible en profile_data.
create or replace function public.cp_strip_identity_profile_data() returns trigger language plpgsql as $$
begin
  new.profile_data := coalesce(new.profile_data,'{}'::jsonb) - 'identityNumber' - 'identity_number' - 'cpDocumentoId' - 'documentoId' - 'founderIdentity';
  if new.identity_number is not null and new.identity_number<>'' and new.identity_number not like 'sha256:%' then new.identity_number:=''; end if;
  return new;
end $$;
drop trigger if exists profiles_cp_strip_identity on public.profiles;
create trigger profiles_cp_strip_identity before insert or update on public.profiles
  for each row execute function public.cp_strip_identity_profile_data();
update public.profiles set profile_data = profile_data - 'identityNumber' - 'identity_number' - 'cpDocumentoId' - 'documentoId' - 'founderIdentity'
  where profile_data ?| array['identityNumber','identity_number','cpDocumentoId','documentoId','founderIdentity'];
