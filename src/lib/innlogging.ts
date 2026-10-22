import { signInWithPopup } from "firebase/auth";
import { auth, firebaseKonfigurert, googleProvider } from "@/lib/firebase";

/**
 * Google-innlogging (eneste innloggingsmetode i ByggNexus).
 * Returnerer en norsk feilmelding, eller null ved suksess / når brukeren selv lukker vinduet.
 */
export async function loggInnMedGoogle(): Promise<string | null> {
  if (!firebaseKonfigurert) return "Innlogging er ikke tilgjengelig i denne versjonen av nettsiden.";
  try {
    await signInWithPopup(auth, googleProvider);
    return null;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return null;
    console.error("[ByggNexus Auth] Innloggingsfeil:", code, (err as Error)?.message);
    if (code === "auth/popup-blocked") return "Nettleseren blokkerte innloggingsvinduet. Tillat popup-vinduer for siden og prøv igjen.";
    if (code === "auth/network-request-failed") return "Ingen nettverksforbindelse. Sjekk tilkoblingen og prøv igjen.";
    return "Innloggingen mislyktes. Prøv igjen.";
  }
}
