import type { ReactNode } from "react";
import { headers } from "vinext/shims/headers";
import type { Metadata } from "vinext/shims/metadata";
import { brandIconPath, brandName } from "./components/BrandLogo";
import { themeInitScript } from "./theme";
import "./globals.css";

const description =
  "Provision and manage virtual machines, monitor resource quotas, and review workspace activity.";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const protocol = requestHeaders.get("x-forwarded-proto") === "https" ? "https" : "http";
  const origin = `${protocol}://${requestHeaders.get("host") ?? ""}`;
  const imagePath = "/vm-interface-share.png";
  const image = {
    url: URL.canParse(origin) ? new URL(imagePath, origin).href : imagePath,
    width: 1200,
    height: 630,
    alt: brandName,
  };

  return {
    title: brandName,
    applicationName: brandName,
    description,
    icons: {
      icon: { url: brandIconPath, type: "image/svg+xml", sizes: "any" },
      apple: { url: "/vm-interface-touch.png", type: "image/png", sizes: "180x180" },
    },
    openGraph: {
      type: "website",
      siteName: brandName,
      title: brandName,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: brandName,
      description,
      images: [image],
    },
  };
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
