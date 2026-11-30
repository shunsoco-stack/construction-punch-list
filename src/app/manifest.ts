import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "施工の是正指示・手直しリスト（なおしノート）",
    short_name: "なおしノート",
    description: "工事の引き渡し前の是正指示と再確認を管理する。",
    lang: "ja",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#142b28",
    background_color: "#f3f5f2",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
