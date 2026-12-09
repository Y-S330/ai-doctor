import type { NextConfig } from "next";

// Safe browser headers for every page. LINKED: the API sets its own in backend SecurityHeaders.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" }, // no guessing file types
  { key: "X-Frame-Options", value: "DENY" }, // the site cannot be put inside another site's frame
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }, // none are used
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // do not announce the framework
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
