import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
