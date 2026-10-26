import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Fjernede emne-/oppgavebank-/teorisider og kalkulatorer → kalkulatoroversikten (bevarer gamle lenker og søkeresultater)
  async redirects() {
    return [
      // Snølastkalkulatoren er en del av den samlede lastkalkulatoren
      { source: "/snolast", destination: "/laster", permanent: true },
      ...["/kategori/:path*", "/oppgavebank", "/hms", "/laer-ros", "/laer-bowtie", "/eta", "/evm", "/cpm", "/kalkyle-risiko", "/hub"].map((source) => ({
        source,
        destination: "/kalkulatorer",
        permanent: true,
      })),
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
