import type { MetadataRoute } from "next";

/** Al guardarla en la pantalla del celular se abre como una app, con su nombre y su icono. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Buenglish · El inglés como suena, en español", short_name: "Buenglish", lang: "es", start_url: "/", display: "standalone", background_color: "#000000", theme_color: "#000000",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }, { src: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  };
}
