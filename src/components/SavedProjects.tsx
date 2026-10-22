"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  type Timestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import Link from "next/link";
import { Panel } from "@/components/ui/Card";
import { Badge, EmptyState } from "@/components/ui/Feedback";
import Icon from "@/components/ui/Icon";
import { TEK17_GRENSER, type Tek17Status } from "@/lib/beregninger/uverdi";

interface UVerdiCalc {
  id: string;
  type: string;
  konstruksjonstype: string;
  uVerdi: number;
  uKorrigert: number;
  tek17Status?: Tek17Status;
  /** Eldre felt — ble aldri lagret av U-verdi, beholdt som reserve */
  meetsTek17?: boolean;
  lag: { material: string; tykkelse: number }[];
  timestamp: Timestamp | null;
}

// Samme status og tekster som U-verdi-kalkulatoren viser
const STATUS: Record<Tek17Status, { tekst: string; farge: string; ikon: string }> = {
  tiltaks:    { tekst: "Oppfyller tiltaksmodellen", farge: "text-ok",     ikon: "check_circle" },
  minstekrav: { tekst: "Oppfyller kun minstekrav",  farge: "text-warn",   ikon: "error" },
  ingen:      { tekst: "Oppfyller ikke TEK17",      farge: "text-danger", ikon: "cancel" },
};

export default function SavedProjects() {
  const [user, setUser] = useState<User | null>(null);
  const [calcs, setCalcs] = useState<UVerdiCalc[]>([]);
  const [laster, setLaster] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setCalcs([]);
        setLaster(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    setLaster(true);
    const q = query(
      collection(db, "users", user.uid, "calculations"),
      orderBy("timestamp", "desc")
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setCalcs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UVerdiCalc, "id">) }))
        );
        setLaster(false);
      },
      (err) => {
        console.error("[ByggNexus] Firestore lese-feil:", err);
        setLaster(false);
      }
    );
    return () => unsub();
  }, [user]);

  if (!user) return null;

  return (
    <Panel title="Mine lagrede beregninger" description="U-verdiberegninger lagret på kontoen din" icon="folder_open">
      {laster ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((i) => <div key={i} className="h-28 rounded-lg bento-skeleton" />)}
        </div>
      ) : calcs.length === 0 ? (
        <EmptyState icon="folder_open" title="Ingen lagrede beregninger ennå">
          Åpne U-verdi-kalkulatoren og trykk <strong>Lagre prosjekt</strong> for å lagre en beregning her.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {calcs.map((c) => {
            const dato = c.timestamp
              ? new Date(c.timestamp.seconds * 1000).toLocaleDateString("nb-NO", {
                  day: "2-digit", month: "short", year: "numeric",
                })
              : "—";
            const konstruksjonsLabel = TEK17_GRENSER[c.konstruksjonstype as keyof typeof TEK17_GRENSER]?.label ?? c.konstruksjonstype;
            const status = STATUS[c.tek17Status ?? (c.meetsTek17 ? "minstekrav" : "ingen")] ?? STATUS.ingen;
            return (
              <li key={c.id}>
                <Link href="/u-verdi" className="block h-full rounded-lg border border-line bg-paper p-4 hover:border-navy/40 hover:shadow-card-hover transition-[border-color,box-shadow]">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="navy">U-verdi</Badge>
                    <span className="text-[0.75rem] text-steel">{dato}</span>
                  </div>
                  <p className="mt-2 text-[0.875rem] font-semibold text-navy">{konstruksjonsLabel}</p>
                  <p className={`mt-1 num text-[1.375rem] font-semibold ${status.farge}`}>
                    {c.uKorrigert?.toFixed(3)} <span className="text-[0.75rem] font-normal text-steel">W/m²K</span>
                  </p>
                  <p className={`mt-1 flex items-center gap-1 text-[0.75rem] font-semibold ${status.farge}`}>
                    <Icon name={status.ikon} size={14} />
                    {status.tekst}
                  </p>
                  <p className="mt-2 text-[0.75rem] text-steel truncate">
                    {c.lag?.length ?? 0} lag · {c.lag?.slice(0, 3).map((l) => l.material).join(", ")}
                    {(c.lag?.length ?? 0) > 3 ? " …" : ""}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
