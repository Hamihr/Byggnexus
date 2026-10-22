"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, User } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

function GoogleIkon() {
  return (
    <svg width="15" height="15" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
      <path fill="#FBBC05" d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z"/>
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.163 6.656 3.58 9 3.58z"/>
    </svg>
  );
}

/** Innlogging med Google. `full` gir full bredde (mobilmeny). */
export default function LoginButton({ full = false }: { full?: boolean }) {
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
    return <div className={`h-9 rounded-md bg-mist ${full ? "w-full" : "w-28"}`} aria-hidden />;
  }

  if (user) {
    const navn = user.displayName?.split(" ")[0] ?? user.email ?? "Bruker";
    return (
      <div className={`flex items-center gap-2 h-9 pl-1 pr-1 rounded-md border border-line bg-paper ${full ? "w-full" : ""}`}>
        {user.photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.photoURL} alt="" width={26} height={26} className="rounded-full shrink-0" referrerPolicy="no-referrer" />
        ) : (
          <span className="grid place-items-center w-[26px] h-[26px] rounded-full bg-navy text-white text-[0.7rem] font-bold shrink-0" aria-hidden>
            {navn[0].toUpperCase()}
          </span>
        )}
        <span className="text-[0.8125rem] font-medium text-navy truncate max-w-[8rem]">{navn}</span>
        <button
          type="button"
          onClick={handleSignOut}
          className={`h-7 px-2 rounded-sm text-[0.75rem] font-medium text-steel hover:text-navy hover:bg-mist transition-colors ${full ? "ml-auto" : ""}`}
        >
          Logg ut
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleSignIn}
      className={`inline-flex items-center justify-center gap-2 h-9 px-3 rounded-md border border-line-strong bg-paper text-[0.8125rem] font-semibold text-navy hover:border-navy transition-colors ${full ? "w-full" : ""}`}
    >
      <GoogleIkon />
      Logg inn
    </button>
  );
}
