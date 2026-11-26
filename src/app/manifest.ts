import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ECO POINT - UPJ Campus Waste Management",
    short_name: "ECO POINT",
    description:
      "Platform bank sampah kampus UPJ dengan sistem poin, misi, dan merchandise.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f9fa",
    theme_color: "#40916c",
    orientation: "portrait",
    icons: [
      {
        src: "/pwa-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
