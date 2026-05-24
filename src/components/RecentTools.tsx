"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRecentTools } from "@/hooks/useRecentTools";

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const m = Math.floor(diff / 60_000);
  const h = Math.floor(diff / 3_600_000);
  const d = Math.floor(diff / 86_400_000);
  if (m < 2) return "nettopp";
  if (m < 60) return `${m} min siden`;
  if (h < 24) return `${h}t siden`;
  return `${d}d siden`;
}

export default function RecentTools() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUserId(u?.uid ?? null));
    return () => unsub();
  }, []);

  const tools = useRecentTools(userId);

  if (!userId || tools.length === 0) return null;

  return (
    <section style={{
      maxWidth: "75rem", margin: "0 auto", padding: "2.5rem 1.5rem 0",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
        <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#005147" }}>
          history
        </span>
        <h2 style={{ fontSize: "1rem", fontWeight: 800, color: "#1e293b", margin: 0 }}>
          Fortsett der du slapp
        </h2>
      </div>

      <div style={{
        display: "flex", gap: "0.625rem", flexWrap: "wrap",
      }}>
        {tools.map((tool) => (
          <Link key={tool.href} href={tool.href} style={{ textDecoration: "none" }}>
            <div
              style={{
                display: "flex", alignItems: "center", gap: "0.625rem",
                padding: "0.625rem 1rem",
                borderRadius: "0.875rem",
                background: "#fff",
                border: "1.5px solid #e2e8f0",
                boxShadow: "0 1px 4px rgba(0,81,71,0.05)",
                transition: "border-color 150ms, box-shadow 150ms",
                cursor: "pointer",
                minWidth: "12rem",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.borderColor = "#005147";
                (e.currentTarget as HTMLDivElement).style.boxShadow = "0 4px 14px rgba(0,81,71,0.11)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.borderColor = "#e2e8f0";
                (e.currentTarget as HTMLDivElement).style.boxShadow = "0 1px 4px rgba(0,81,71,0.05)";
              }}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontSize: "18px", color: "#005147", flexShrink: 0 }}
              >
                {tool.icon}
              </span>
              <div>
                <p style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#1e293b", margin: 0, lineHeight: 1.3 }}>
                  {tool.label}
                </p>
                <p style={{ fontSize: "0.65rem", color: "#94a3b8", margin: 0 }}>
                  {timeAgo(tool.visitedAt)}
                </p>
              </div>
              <span
                className="material-symbols-outlined"
                style={{ fontSize: "14px", color: "#cbd5e1", marginLeft: "auto" }}
              >
                arrow_forward
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
