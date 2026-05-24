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
    <section style={{
      maxWidth: "75rem", margin: "0 auto", padding: "3rem 1.5rem 4rem",
      borderTop: "1px solid #e2e8f0",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "1.25rem" }}>
        <span className="material-symbols-outlined" style={{ fontSize: "22px", color: "#005147" }}>folder_open</span>
        <h2 style={{ fontSize: "1.125rem", fontWeight: 800, color: "#1e293b", margin: 0 }}>
          Mine lagrede prosjekter
        </h2>
      </div>

      {laster ? (
        <div style={{ display: "flex", gap: "0.75rem" }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ height: "5rem", flex: 1, borderRadius: "0.75rem", background: "#f1f5f9", opacity: 0.6 }} />
          ))}
        </div>
      ) : calcs.length === 0 ? (
        <div style={{
          padding: "2rem", borderRadius: "0.875rem", border: "1.5px dashed #cbd5e1",
          color: "#94a3b8", fontSize: "0.875rem", textAlign: "center",
        }}>
          Ingen lagrede beregninger ennå — åpne en kalkulator og trykk{" "}
          <strong>Lagre prosjekt</strong>.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(14rem, 1fr))", gap: "0.875rem" }}>
          {calcs.map((c) => {
            const dato = c.timestamp
              ? new Date(c.timestamp.seconds * 1000).toLocaleDateString("nb-NO", {
                  day: "2-digit", month: "short", year: "numeric",
                })
              : "—";
            const konstruksjonsLabel = KONSTRUKSJONSTYPE_LABEL[c.konstruksjonstype] ?? c.konstruksjonstype;
            return (
              <Link
                key={c.id}
                href="/u-verdi"
                style={{ textDecoration: "none" }}
              >
                <div
                  style={{
                    padding: "1rem 1.125rem",
                    borderRadius: "0.875rem",
                    background: "#fff",
                    border: "1.5px solid #e2e8f0",
                    boxShadow: "0 1px 4px rgba(0,81,71,0.06)",
                    transition: "box-shadow 150ms, border-color 150ms",
                    cursor: "pointer",
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLDivElement).style.borderColor = "#005147";
                    (e.currentTarget as HTMLDivElement).style.boxShadow = "0 4px 16px rgba(0,81,71,0.12)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLDivElement).style.borderColor = "#e2e8f0";
                    (e.currentTarget as HTMLDivElement).style.boxShadow = "0 1px 4px rgba(0,81,71,0.06)";
                  }}
                >
                  {/* Type-badge */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                    <span style={{
                      fontSize: "0.6rem", fontWeight: 700, letterSpacing: "0.08em",
                      textTransform: "uppercase", color: "#005147",
                      background: "#ccfbf1", padding: "0.2rem 0.5rem", borderRadius: "9999px",
                    }}>
                      U-verdi
                    </span>
                    <span style={{ fontSize: "0.65rem", color: "#94a3b8" }}>{dato}</span>
                  </div>

                  {/* Konstruksjonstype */}
                  <p style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#1e293b", margin: "0 0 0.375rem" }}>
                    {konstruksjonsLabel}
                  </p>

                  {/* U-verdi */}
                  <p style={{ fontSize: "1.375rem", fontWeight: 800, color: c.meetsTek17 ? "#16a34a" : "#dc2626", margin: "0 0 0.25rem" }}>
                    {c.uKorrigert?.toFixed(3)}{" "}
                    <span style={{ fontSize: "0.7rem", fontWeight: 500, color: "#64748b" }}>W/m²K</span>
                  </p>

                  {/* TEK17-status */}
                  <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "13px", color: c.meetsTek17 ? "#16a34a" : "#dc2626" }}>
                      {c.meetsTek17 ? "check_circle" : "cancel"}
                    </span>
                    <span style={{ fontSize: "0.7rem", color: c.meetsTek17 ? "#16a34a" : "#dc2626", fontWeight: 600 }}>
                      {c.meetsTek17 ? "TEK17 OK" : "Tilfredsstiller ikke TEK17"}
                    </span>
                  </div>

                  {/* Lag-oversikt */}
                  <p style={{ fontSize: "0.65rem", color: "#94a3b8", marginTop: "0.5rem", margin: "0.5rem 0 0" }}>
                    {c.lag?.length ?? 0} lag ·{" "}
                    {c.lag?.slice(0, 3).map((l) => l.material).join(", ")}
                    {(c.lag?.length ?? 0) > 3 ? "…" : ""}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
