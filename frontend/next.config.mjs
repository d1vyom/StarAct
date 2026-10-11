/** @type {import('next').NextConfig} */
export function buildDirectory(runId) {
  if (!runId) return '.next';
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId)) throw new Error('Invalid isolated browser run ID');
  return `.next/e2e-${runId}`;
}
const nextConfig = {
  reactStrictMode: true,
  distDir: buildDirectory(process.env.E2E_RUN_ID),
};

export default nextConfig;
