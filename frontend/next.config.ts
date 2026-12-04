import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      // Supabase Storage — direct (dev / fallback)
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      // AWS CloudFront CDN — production image delivery
      {
        protocol: 'https',
        hostname: process.env.NEXT_PUBLIC_CDN_URL
          ? new URL(process.env.NEXT_PUBLIC_CDN_URL).hostname
          : '*.cloudfront.net',
        pathname: '/**',
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  

  // Strict mode catches subtle React bugs early
  reactStrictMode: true,

  // The "shipper" role/portal was renamed to "corporate", and "loads" was
  // renamed to "deliveries" — keep any bookmarked or shared old links
  // working instead of 404ing.
  async redirects() {
    return [
      {
        source: '/shipper/:path*',
        destination: '/corporate/:path*',
        permanent: true,
      },
      {
        source: '/:portal(admin|corporate|residential)/loads/:path*',
        destination: '/:portal/deliveries/:path*',
        permanent: true,
      },
    ]
  },

  // The Private Business Introduction is only for people given the QR code or
  // link: tell every crawler not to index it, follow it or cache it.
  async headers() {
    return [
      {
        source: '/private-business-introduction',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, noimageindex' }],
      },
    ]
  },

  // Standalone output for Docker / EC2 deployment if needed
  // output: 'standalone',
}

export default nextConfig
