"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, User } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

export default function LoginButton() {
  const [user, setUser] = useState<User | null>(null);
  const [laster, setLaster] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLaster(false);
    });
    return () => unsub();
  }, []);

  async function handleSignIn() {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      // Ignorer stille hvis brukeren lukker popup-vinduet
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      console.error("[ByggNexus Auth] Innloggingsfeil:", err);
      console.error("[ByggNexus Auth] Feilkode:", code);
      console.error("[ByggNexus Auth] Melding:", (err as Error)?.message);
    }
  }

  async function handleSignOut() {
    try {
      await signOut(auth);
      sessionStorage.clear();
    } catch (err) {
      console.error("Utloggingsfeil:", err);
    }
  }

  if (laster) {
    return (
      <div style={{ height: "2.5rem", borderRadius: "0.75rem", background: "var(--color-surface-low)", opacity: 0.5 }} />
    );
  }

  if (user) {
    return (
      <div style={{
        display: "flex", alignItems: "center", gap: "0.625rem",
        padding: "0.5rem 0.625rem",
        borderRadius: "0.75rem",
        background: "rgba(0,81,71,0.06)",
        border: "1px solid rgba(0,81,71,0.12)",
      }}>
        {user.photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.photoURL}
            alt={user.displayName ?? "Bruker"}
            width={28}
            height={28}
            style={{ borderRadius: "50%", flexShrink: 0, border: "1.5px solid rgba(0,81,71,0.2)" }}
          />
        ) : (
          <div style={{
            width: 28, height: 28, borderRadius: "50%", flexShrink: 0,
            background: "#005147", color: "#fff",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "0.75rem", fontWeight: 700,
          }}>
            {(user.displayName ?? user.email ?? "?")[0].toUpperCase()}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{
            fontSize: "0.7rem", fontWeight: 600,
            color: "var(--color-on-surface)",
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>
            {user.displayName?.split(" ")[0] ?? user.email}
          </p>
          <button
            onClick={handleSignOut}
            style={{
              background: "none", border: "none", padding: 0, cursor: "pointer",
              fontSize: "0.6rem", color: "var(--color-outline)",
              fontFamily: "Manrope, sans-serif", fontWeight: 500,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "#005147")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "var(--color-outline)")}
          >
            Logg ut
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={handleSignIn}
      style={{
        width: "100%", display: "flex", alignItems: "center", justifyContent: "center",
        gap: "0.5rem", padding: "0.5rem 0.75rem",
        borderRadius: "0.75rem",
        border: "1.5px solid rgba(0,81,71,0.3)",
        background: "none", cursor: "pointer",
        fontFamily: "Manrope, sans-serif",
        fontSize: "0.75rem", fontWeight: 600,
        color: "#005147",
        transition: "background 120ms, border-color 120ms",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = "rgba(0,81,71,0.06)";
        e.currentTarget.style.borderColor = "#005147";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = "none";
        e.currentTarget.style.borderColor = "rgba(0,81,71,0.3)";
      }}
    >
      {/* Google G-ikon */}
      <svg width="14" height="14" viewBox="0 0 18 18" aria-hidden="true">
        <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
        <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
        <path fill="#FBBC05" d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z"/>
        <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.163 6.656 3.58 9 3.58z"/>
      </svg>
      Logg inn med Google
    </button>
  );
}
