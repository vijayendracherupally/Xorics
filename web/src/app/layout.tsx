import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import { Shell } from "@/components/Shell";
import { WaitingProvider } from "@/components/Waiting";
import { PeopleProvider } from "@/components/People";
import { Visits } from "@/components/Visits";
import "./globals.css";

// Bricolage carries every statement the product makes; JetBrains carries every
// receipt underneath it. The pairing is the identity - do not add a third.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

// The old description ended "and nothing is recorded", which stopped being true
// when the record and the kept threads arrived. The call itself still is not.
const DESCRIPTION =
  "Say out loud where you are stuck on a coding problem. Get matched live with somebody stuck on the same kind of thing, and keep a record of how you think. The call itself is never recorded.";

// metadataBase + openGraph so a link pasted into WhatsApp previews with the
// name rather than a bare URL - that is how the first users will arrive.
export const metadata: Metadata = {
  metadataBase: new URL("https://xorics.com"),
  title: "Xorics",
  description: DESCRIPTION,
  openGraph: {
    siteName: "Xorics",
    title: "Xorics",
    description: DESCRIPTION,
    url: "/",
    type: "website",
  },
  // The picture itself is `opengraph-image.tsx`; this asks for it large.
  twitter: {
    card: "summary_large_image",
    title: "Xorics",
    description: DESCRIPTION,
  },
};

// `viewport-fit=cover` so the tab bar can sit under a phone's home indicator
// and pad itself by the safe area, instead of the browser leaving a band.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0b0c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Outside the frame, so the lobby outlives every route but a room.
            People wraps it: whether somebody owes an answer about their last
            room decides whether they are in the lobby at all. */}
        <PeopleProvider>
          <WaitingProvider>
            <Shell>{children}</Shell>
          </WaitingProvider>
        </PeopleProvider>
        <Visits />
      </body>
    </html>
  );
}
