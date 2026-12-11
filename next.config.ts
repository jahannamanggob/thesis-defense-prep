import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the Next.js development badge (the black "N" circle) while running npm run dev.
  // It only appears in development and never shows on a deployed site anyway.
  devIndicators: false,
  // Server-only packages: reading PDF/DOCX uploads and rendering report PDFs in API routes
  serverExternalPackages: ["mammoth", "unpdf", "@react-pdf/renderer"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;