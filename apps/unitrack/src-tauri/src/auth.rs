//! Password hashing commands.
//!
//! The data layer for UniTrack runs through `tauri-plugin-sql` in the
//! frontend, but password hashes must never be computed in JavaScript.
//! These two commands are the only credential-handling code in Rust:
//! the frontend invokes them to hash a new password and to verify a
//! login attempt against a stored Argon2 hash.

use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};

/// Hash a plaintext password with Argon2id, returning a PHC-format string
/// (algorithm, parameters and salt are all embedded in the output).
#[tauri::command]
pub fn hash_password(password: String) -> Result<String, String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|err| err.to_string())
}

/// Verify a plaintext password against a stored PHC-format Argon2 hash.
#[tauri::command]
pub fn verify_password(password: String, hash: String) -> Result<bool, String> {
    let parsed = PasswordHash::new(&hash).map_err(|err| err.to_string())?;
    Ok(Argon2::default()
        .verify_password(password.as_bytes(), &parsed)
        .is_ok())
}
