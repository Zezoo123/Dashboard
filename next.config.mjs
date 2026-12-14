/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets a test build go to its own folder so it does not disturb a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The screens read these files while the site runs (data tables, the model run, the notebook, the generator script,
  // the design ERD and the page sources that Lineage scans), so a host such as Vercel must ship them with every page.
  experimental: {
    outputFileTracingIncludes: {
      "/**": ["./data/**/*", "./notebooks/events.csv", "./notebooks/forecasting.ipynb", "./notebooks/requirements.txt", "./notebooks/output/**/*", "./scripts/**/*", "./docs/**/*", "./app/**/*", "./lib/**/*", "./components/**/*", "./README.md", "./package.json"],
    },
  },
  // Old links from before the screens were reorganised.
  async redirects() {
    return [
      { source: "/pricing", destination: "/automotive/pricing", permanent: false },
      { source: "/retention", destination: "/automotive/aftersales", permanent: false },
      { source: "/technicians", destination: "/automotive/aftersales/technicians", permanent: false },
      { source: "/ask", destination: "/group/copilot", permanent: false },
    ];
  },
};
export default nextConfig;
