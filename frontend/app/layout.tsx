import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Sunphora — Solar Cold Storage & Water Pump Management",
    template: "%s · Sunphora",
  },
  description:
    "Sunphora is an end-to-end platform for monitoring and financing solar-powered cold storage and agricultural water pumps.",
  applicationName: "Sunphora",
  keywords: ["solar", "cold storage", "water pump", "agriculture", "monitoring", "financing"],
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
