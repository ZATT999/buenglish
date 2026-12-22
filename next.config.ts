import type { NextConfig } from "next";

// Con la página aislada, el navegador deja usar varios hilos: la voz natural y el revisor de pronunciación tardan menos de la mitad.
// «credentialless» no obliga a los servidores de audio a mandar permisos especiales.
const ISOLATED = [{ key: "Cross-Origin-Opener-Policy", value: "same-origin" }, { key: "Cross-Origin-Embedder-Policy", value: "credentialless" }];

const config: NextConfig = {
  reactStrictMode: true,
  turbopack: { root: __dirname },
  // Las frases guardadas se leen del disco: hay que decirle a Vercel que las lleve con esa función
  outputFileTracingIncludes: { "/api/word": ["./data/frases/*.json"] },
  headers: async () => [{ source: "/(.*)", headers: ISOLATED }],
};
export default config;
