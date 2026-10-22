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

interface UVerdiCalc {
  id: string;
  type: string;
  konstruksjonstype: string;
  uVerdi: number;
  uKorrigert: number;
  meetsTek17: boolean;
  lag: { material: string; tykkelse: number }[];
  timestamp: Timestamp | null;
}

const KONSTRUKSJONSTYPE_LABEL: Record<string, string> = {
  yttervegg: "Yttervegg",
  tak: "Tak",
  "gulv-fri": "Gulv mot det fri",
  gulv: "Gulv på grunn",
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
            const konstruksjonsLabel = KONSTRUKSJONSTYPE_LABEL[c.konstruksjonstype] ?? c.konstruksjonstype;
            return (
              <li key={c.id}>
                <Link href="/u-verdi" className="block h-full rounded-lg border border-line bg-paper p-4 hover:border-navy/40 hover:shadow-card-hover transition-[border-color,box-shadow]">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="navy">U-verdi</Badge>
                    <span className="text-[0.75rem] text-steel">{dato}</span>
                  </div>
                  <p className="mt-2 text-[0.875rem] font-semibold text-navy">{konstruksjonsLabel}</p>
                  <p className={`mt-1 num text-[1.375rem] font-semibold ${c.meetsTek17 ? "text-ok" : "text-danger"}`}>
                    {c.uKorrigert?.toFixed(3)} <span className="text-[0.75rem] font-normal text-steel">W/m²K</span>
                  </p>
                  <p className={`mt-1 flex items-center gap-1 text-[0.75rem] font-semibold ${c.meetsTek17 ? "text-ok" : "text-danger"}`}>
                    <Icon name={c.meetsTek17 ? "check_circle" : "cancel"} size={14} />
                    {c.meetsTek17 ? "Oppfyller TEK17" : "Oppfyller ikke TEK17"}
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
