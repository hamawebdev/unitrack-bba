import { invoke } from "@tauri-apps/api/core";

// Thin wrappers over the Rust Argon2 commands (src-tauri/src/auth.rs).
// Password hashes are never computed in JavaScript.

/** Hash a plaintext password, returning a PHC-format Argon2 string. */
export function hashPassword(password: string): Promise<string> {
  return invoke<string>("hash_password", { password });
}

/** Verify a plaintext password against a stored PHC-format Argon2 hash. */
export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return invoke<boolean>("verify_password", { password, hash });
}
