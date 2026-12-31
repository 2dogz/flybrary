import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title: "Flybrary — Your tying bench",
 description: "A personal searchable fly pattern library and material inventory.",
 icons: { icon: "/favicon.svg" },
};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
 return <html lang="en"><body>{children}</body></html>;
}
