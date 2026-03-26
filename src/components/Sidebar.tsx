"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface Category {
  id: string;
  label: string;
  icon: string;
  description: string;
}

export default function Sidebar({ categories }: { categories: Category[] }) {
  const pathname = usePathname();

  return (
    <aside className="w-64 flex-shrink-0 flex flex-col h-full overflow-y-auto" style={{ backgroundColor: "var(--color-surface-lowest)", boxShadow: "var(--shadow-card)" }}>
      {/* Logo */}
      <div className="px-6 py-5" style={{ borderBottom: "1px solid var(--color-surface-high)" }}>
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            <span style={{ color: "white", fontSize: "0.75rem", fontWeight: 700 }}>BN</span>
          </div>
          <span style={{ fontSize: "1.125rem", fontWeight: 800, letterSpacing: "-0.025em", color: "var(--color-on-surface)" }}>ByggNexus</span>
        </Link>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Læringsportal for byggfag</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4">
        <p className="section-label px-3 mb-2">Emner</p>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          {categories.map((cat) => {
            const isActive = pathname.startsWith(`/kategori/${cat.id}`);
            return (
              <Link
                key={cat.id}
                href={`/kategori/${cat.id}`}
                className={`nav-link${isActive ? " nav-link-active" : ""}`}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>{cat.icon}</span>
                <span style={{ fontSize: "0.875rem", lineHeight: "1.25" }}>{cat.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="px-6 py-4" style={{ borderTop: "1px solid var(--color-surface-high)" }}>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>Basert på Obsidian-vault</p>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>Oslo-klima · GD 3 666 Kd</p>
      </div>
    </aside>
  );
}
