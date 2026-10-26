import { MetadataRoute } from "next";

const BASE = "https://www.byggnexus.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    { url: `${BASE}/`, priority: 1.0, changeFrequency: "weekly" as const },
    { url: `${BASE}/kalkulatorer`, priority: 0.9, changeFrequency: "monthly" as const },
    { url: `${BASE}/u-verdi`, priority: 0.9, changeFrequency: "monthly" as const },
    { url: `${BASE}/ros`, priority: 0.8, changeFrequency: "monthly" as const },
    { url: `${BASE}/bowtie`, priority: 0.8, changeFrequency: "monthly" as const },
    { url: `${BASE}/sja`, priority: 0.8, changeFrequency: "monthly" as const },
    { url: `${BASE}/skaderisiko`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${BASE}/wbs`, priority: 0.8, changeFrequency: "monthly" as const },
    { url: `${BASE}/pert-standard`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${BASE}/pert-avansert`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${BASE}/lcc`, priority: 0.8, changeFrequency: "monthly" as const },
    { url: `${BASE}/tg`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${BASE}/overvann`, priority: 0.8, changeFrequency: "monthly" as const },
    { url: `${BASE}/koordinat`, priority: 0.6, changeFrequency: "monthly" as const },
    { url: `${BASE}/varmetap`,  priority: 0.8, changeFrequency: "monthly" as const },
    { url: `${BASE}/snolast`,   priority: 0.6, changeFrequency: "monthly" as const },
    { url: `${BASE}/sha-plan`,  priority: 0.8, changeFrequency: "monthly" as const },
    { url: `${BASE}/dashboard`, priority: 0.5, changeFrequency: "monthly" as const },
    { url: `${BASE}/om`, priority: 0.5, changeFrequency: "yearly" as const },
  ];

  return staticRoutes.map((r) => ({
    url: r.url,
    lastModified: new Date(),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}
