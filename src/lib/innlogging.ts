import { hentFirebase, lastetFirebase, startBrukerlytting } from "@/lib/bruker";

/**
 * Google-innlogging (eneste innloggingsmetode i ByggNexus).
 * Returnerer en norsk feilmelding, eller null ved suksess / når brukeren selv lukker vinduet.
 *
 * Er Firebase allerede lastet (forhåndslastet ved peker/fokus på knappen), åpnes
 * innloggingsvinduet uten ventetid, slik at nettleseren ikke blokkerer det.
 */
export async function loggInnMedGoogle(): Promise<string | null> {
  try {
    const [{ auth, firebaseKonfigurert, googleProvider }, { signInWithPopup }] = lastetFirebase ?? (await hentFirebase());
    if (!firebaseKonfigurert) return "Innlogging er ikke tilgjengelig i denne versjonen av nettsiden.";
    startBrukerlytting();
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

/** Logger ut. */
export async function loggUt(): Promise<void> {
  const [{ auth }, { signOut }] = await hentFirebase();
  await signOut(auth);
}
