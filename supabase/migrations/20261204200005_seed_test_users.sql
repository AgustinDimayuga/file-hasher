insert into public.users (email, password_hash) values
  ('agustin@secureshare.test', extensions.crypt('ChangeMe123!', extensions.gen_salt('bf'))),
  ('guy@secureshare.test', extensions.crypt('ChangeMe123!', extensions.gen_salt('bf')));
