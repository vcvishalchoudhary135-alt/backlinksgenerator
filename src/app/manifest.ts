import type { MetadataRoute } from "next";
import { SITE_NAME } from "../lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: "Generate free discovery backlinks with visible loading and exportable reports.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#2f6fdb",
    icons: [{ src: "/icon", sizes: "64x64", type: "image/png" }],
  };
}
