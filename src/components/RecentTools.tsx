"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRecentTools } from "@/hooks/useRecentTools";
import { Panel } from "@/components/ui/Card";
import { finnKalkulator } from "@/lib/kalkulatorer";
import KalkulatorIkon from "@/components/KalkulatorIkon";
import Icon from "@/components/ui/Icon";

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const m = Math.floor(diff / 60_000);
  const h = Math.floor(diff / 3_600_000);
  const d = Math.floor(diff / 86_400_000);
  if (m < 2) return "nettopp";
  if (m < 60) return `${m} min siden`;
  if (h < 24) return `${h} t siden`;
  return `${d} d siden`;
}

/** «Fortsett der du slapp» — synkronisert via kontoen (kun innlogget). */
export default function RecentTools() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUserId(u?.uid ?? null));
    return () => unsub();
  }, []);

  const tools = useRecentTools(userId);

  if (!userId || tools.length === 0) return null;

  return (
    <Panel title="Sist brukt på tvers av enheter" description="Synkronisert med kontoen din" icon="cloud" bodyClassName="p-2">
      <ul>
        {tools.map((tool) => (
          <li key={tool.href}>
            <Link href={tool.href} className="group flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-mist">
              <KalkulatorIkon href={tool.href} size={18} className="text-navy" />
              <span className="flex-1 min-w-0 text-[0.875rem] font-medium text-navy truncate">{finnKalkulator(tool.href)?.navn ?? tool.label}</span>
              <span className="text-[0.75rem] text-steel whitespace-nowrap">{timeAgo(tool.visitedAt)}</span>
              <Icon name="arrow_forward" size={16} className="text-line-strong group-hover:text-navy transition-colors" />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
