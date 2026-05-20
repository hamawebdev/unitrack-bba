-- Seed the default Admin account.
--
-- password_hash below is an Argon2id hash of the password "admin123"
-- (PHC format: $argon2id$v=19$m=65536,t=2,p=1$...). It verifies against the
-- Rust `verify_password` command, so the admin can sign in directly at the
-- login screen with:
--     email:    admin@unitrack.local
--     password: admin123
-- must_change_password is 0, so login goes straight to the dashboard.
INSERT INTO users (email, name, password_hash, role, must_change_password, is_active)
VALUES (
  'admin@unitrack.local',
  'Administrator',
  '$argon2id$v=19$m=65536,t=2,p=1$4iOPaeqxi/R+8WQYVNKxpZiXVXgSdHZUIpiroD3Cg8Y$yNLKxkcJ9ONpopT0jjpjT4xcdRPPvX4OhKjgYviekhc',
  'Admin',
  0,
  1
);

-- A starter academic year so the app is usable immediately after login.
INSERT INTO academic_years (name, is_active) VALUES ('2025-2026', 1);
INSERT INTO semesters (academic_year_id, name)
VALUES (1, 'Semester 1'), (1, 'Semester 2');
