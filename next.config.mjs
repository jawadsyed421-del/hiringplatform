export default {
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  turbopack: { root: import.meta.dirname },
  serverExternalPackages: ["@electric-sql/pglite", "@react-pdf/renderer"],
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};
