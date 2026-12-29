import type { NextConfig } from "next";

// Everything named NEXT_PUBLIC_ is sent to the browser. A secret key there
// gives every visitor full access to the database, past row-level security.
if (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.startsWith("sb_secret_")) {
  console.error(
    "\nSECURITY: NEXT_PUBLIC_SUPABASE_ANON_KEY holds a secret key. Replace it with the publishable key (sb_publishable_…) and revoke the secret key in Supabase.\n",
  );
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
