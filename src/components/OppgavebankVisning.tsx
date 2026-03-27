"use client";
import { useState } from "react";
import { OPPGAVEBANK, type OppgaveKategori, type OppgaveFag } from "@/lib/oppgavebank-data";
import VisBeregning from "./VisBeregning";

// ── Hjelpefunksjoner ─────────────────────────────────────────────────────────

function KategoriTab({
  kat,
  aktiv,
  onClick,
}: {
  kat: OppgaveKategori;
  aktiv: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "0.625rem 1rem",
        borderRadius: "0.75rem",
        border: "none",
        cursor: "pointer",
        fontFamily: "Manrope, sans-serif",
        fontSize: "0.875rem",
        fontWeight: aktiv ? 700 : 500,
        backgroundColor: aktiv ? "var(--color-secondary-container)" : "transparent",
        color: aktiv ? "var(--color-primary)" : "var(--color-on-surface-variant)",
        transition: "all 150ms",
      }}
      onMouseEnter={(e) => {
        if (!aktiv) e.currentTarget.style.backgroundColor = "var(--color-surface-container)";
      }}
      onMouseLeave={(e) => {
        if (!aktiv) e.currentTarget.style.backgroundColor = "transparent";
      }}
    >
      <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>
        {kat.icon}
      </span>
      {kat.tittel}
    </button>
  );
}

function OppgaveKort({
  fag,
  kategoriId,
  fagIndex,
}: {
  fag: OppgaveFag;
  kategoriId: string;
  fagIndex: number;
}) {
  return (
    <div
      style={{
        backgroundColor: "var(--color-surface-lowest)",
        borderRadius: "1.5rem",
        padding: "1.5rem",
        boxShadow: "var(--shadow-card)",
      }}
    >
      {/* Fagheader */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <div
          style={{
            width: "2rem",
            height: "2rem",
            borderRadius: "0.5rem",
            backgroundColor: "var(--color-secondary-container)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            fontSize: "0.75rem",
            fontWeight: 800,
            color: "var(--color-primary)",
          }}
        >
          {fagIndex + 1}
        </div>
        <div>
          <h3
            style={{
              fontSize: "1rem",
              fontWeight: 700,
              color: "var(--color-on-surface)",
              letterSpacing: "-0.01em",
            }}
          >
            {fag.fag}
          </h3>
          <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>
            Kilde: {fag.kilde} · {fag.oppgaver.length} oppgaver
          </p>
        </div>
      </div>

      {/* Oppgaveliste */}
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {fag.oppgaver.map((oppgave, i) => (
          <div
            key={oppgave.id}
            style={{
              padding: "1rem 1.25rem",
              backgroundColor: "var(--color-surface-low)",
              borderRadius: "0.875rem",
            }}
          >
            {/* Oppgavenummer + spørsmål */}
            <div style={{ display: "flex", gap: "0.625rem", marginBottom: "0.5rem" }}>
              <span
                style={{
                  minWidth: "1.5rem",
                  height: "1.5rem",
                  borderRadius: "9999px",
                  backgroundColor: "var(--color-primary)",
                  color: "white",
                  fontSize: "0.6875rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  marginTop: "0.125rem",
                }}
              >
                {i + 1}
              </span>
              <p
                style={{
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  color: "var(--color-on-surface)",
                  lineHeight: 1.55,
                }}
                dangerouslySetInnerHTML={{
                  __html: oppgave.spørsmål
                    .replace(/\$([^$]+)\$/g, "<em>$1</em>")
                    .replace(/\\\\/g, ""),
                }}
              />
            </div>

            {/* Vis fasit */}
            <div style={{ paddingLeft: "2.125rem" }}>
              <VisBeregning label="Vis fasit">
                <p
                  style={{ whiteSpace: "pre-wrap" }}
                  dangerouslySetInnerHTML={{
                    __html: oppgave.fasit
                      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
                      .replace(/\$([^$]+)\$/g, "<em>$1</em>")
                      .replace(/\\\\/g, ""),
                  }}
                />
              </VisBeregning>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Statistikk-tall ──────────────────────────────────────────────────────────

function totalOppgaver(kat: OppgaveKategori): number {
  return kat.fag.reduce((sum, f) => sum + f.oppgaver.length, 0);
}

// ── Hoveddkomponent ──────────────────────────────────────────────────────────

export default function OppgavebankVisning() {
  const [aktivKatId, setAktivKatId] = useState(OPPGAVEBANK[0].id);

  const aktivKat = OPPGAVEBANK.find((k) => k.id === aktivKatId) ?? OPPGAVEBANK[0];
  const totalt = OPPGAVEBANK.reduce((sum, k) => sum + totalOppgaver(k), 0);

  return (
    <div style={{ maxWidth: "72rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>
      {/* ── Hero ── */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.875rem", marginBottom: "0.625rem" }}>
          <div
            style={{
              width: "2.75rem",
              height: "2.75rem",
              borderRadius: "0.875rem",
              background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <span className="material-symbols-outlined" style={{ color: "white", fontSize: "1.375rem" }}>
              quiz
            </span>
          </div>
          <h1
            style={{
              fontSize: "2.25rem",
              fontWeight: 800,
              letterSpacing: "-0.025em",
              color: "var(--color-on-surface)",
            }}
          >
            Oppgavebank
          </h1>
        </div>
        <p
          style={{
            fontSize: "1rem",
            color: "var(--color-on-surface-variant)",
            maxWidth: "40rem",
            lineHeight: 1.6,
          }}
        >
          Øv deg på eksamensspørsmål fra alle fagmoduler. Klikk{" "}
          <strong style={{ color: "var(--color-primary)" }}>Vis fasit ▼</strong> for å se
          løsningsforslaget — prøv selv først!
        </p>

        {/* Statistikkrad */}
        <div
          style={{
            display: "flex",
            gap: "1.5rem",
            marginTop: "1.25rem",
            padding: "1rem 1.5rem",
            backgroundColor: "var(--color-surface-lowest)",
            borderRadius: "1rem",
            boxShadow: "var(--shadow-card)",
            width: "fit-content",
            flexWrap: "wrap",
          }}
        >
          <div>
            <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)", lineHeight: 1 }}>
              {totalt}
            </p>
            <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>
              Oppgaver totalt
            </p>
          </div>
          {OPPGAVEBANK.map((k) => (
            <div key={k.id}>
              <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-on-surface-variant)", lineHeight: 1 }}>
                {totalOppgaver(k)}
              </p>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>
                {k.tittel.split(" ")[0]}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Kategori-faner ── */}
      <div
        style={{
          display: "flex",
          gap: "0.375rem",
          flexWrap: "wrap",
          padding: "0.5rem",
          backgroundColor: "var(--color-surface-lowest)",
          borderRadius: "1rem",
          boxShadow: "var(--shadow-card)",
          marginBottom: "2rem",
        }}
      >
        {OPPGAVEBANK.map((kat) => (
          <KategoriTab
            key={kat.id}
            kat={kat}
            aktiv={kat.id === aktivKatId}
            onClick={() => setAktivKatId(kat.id)}
          />
        ))}
      </div>

      {/* ── Bento-grid med oppgavekort ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(12, 1fr)",
          gap: "1.5rem",
          alignItems: "start",
        }}
      >
        {aktivKat.fag.map((fag, index) => (
          <div
            key={fag.id}
            className={
              // Første kort tar full bredde, resten 6/6
              index === 0 && aktivKat.fag.length % 2 !== 0 ? "bento-col-12" : "bento-col-6"
            }
          >
            <OppgaveKort fag={fag} kategoriId={aktivKat.id} fagIndex={index} />
          </div>
        ))}
      </div>
    </div>
  );
}
