/** @type {import('next').NextConfig} */
const config = {
  // Static export — required so the Tauri webview can serve the frontend
  // from disk. No API routes, no runtime server components, no middleware.
  output: "export",
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  reactStrictMode: true,
};

export default config;
