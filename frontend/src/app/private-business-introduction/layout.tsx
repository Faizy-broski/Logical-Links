import type { Metadata } from "next";

// Private page: reachable only through the QR code / direct link LLC hands out.
// It is not linked from anywhere on the public site and is kept out of search.
export const metadata: Metadata = {
  title: "Private Business Introduction",
  description: "A private introduction to Logical Links Corp.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
};

export default function PrivateIntroLayout({ children }: { children: React.ReactNode }) {
  return children;
}
