import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer
      style={{
        paddingTop: "2rem",
        paddingBottom: "1.5rem",
        paddingLeft: "2rem",
        paddingRight: "2rem",
        textAlign: "center",
        backgroundColor: "var(--color-surface)",
      }}
    >
      <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", letterSpacing: "0.02em" }}>
        © 2026 &nbsp;·&nbsp; Hamim Ihrari &nbsp;·&nbsp; hamimihrari@gmail.com &nbsp;·&nbsp; Student · Fagskolen Oslo · Bygg og anlegg
      </p>
      <p style={{ marginTop: "0.5rem" }}>
        <Link
          href="/om"
          style={{ fontSize: "0.75rem", color: "var(--color-outline)", textDecoration: "none", fontWeight: 600 }}
        >
          Om ByggNexus
        </Link>
      </p>
    </footer>
  );
}
