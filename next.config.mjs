export default {
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  turbopack: { root: import.meta.dirname },
  serverExternalPackages: ["@electric-sql/pglite", "@react-pdf/renderer"],
  // The public Supabase certificate is read at run time, so it must be shipped with the server code.
  outputFileTracingIncludes: { "/**": ["./supabase/ca.crt"] },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};
