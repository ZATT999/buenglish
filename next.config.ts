import type { NextConfig } from "next";

// Con la página aislada, el navegador deja usar varios hilos: la voz natural y el revisor de pronunciación tardan menos de la mitad.
// «credentialless» no obliga a los servidores de audio a mandar permisos especiales.
const ISOLATED = [{ key: "Cross-Origin-Opener-Policy", value: "same-origin" }, { key: "Cross-Origin-Embedder-Policy", value: "credentialless" }];

const DATA = ["./data/**/*"];

const config: NextConfig = {
  reactStrictMode: true,
  turbopack: { root: __dirname },
  // Las frases guardadas se leen del disco: hay que decirle a Vercel que las lleve con cada función que las usa
  outputFileTracingIncludes: { "/api/word": DATA, "/api/es": DATA, "/api/phrases": DATA, "/api/suggest": DATA, "/api/ai": DATA, "/api/reading": ["./data/lecturas.json"] },
  headers: async () => [
    { source: "/(.*)", headers: ISOLATED },
    // El nombre de cada grabación cambia si cambia lo que lleva: guardada una vez, no se vuelve a pedir
    { source: "/audio/:name", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
  ],
};
export default config;
