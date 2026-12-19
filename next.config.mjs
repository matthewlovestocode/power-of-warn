/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export', // plain static files in ./out, so it runs on Render's free static hosting
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
