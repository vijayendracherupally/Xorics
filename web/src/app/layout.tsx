import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Caveat, JetBrains_Mono } from "next/font/google";
import { Shell } from "@/components/Shell";
import { WaitingProvider } from "@/components/Waiting";
import { PeopleProvider } from "@/components/People";
import { Visits } from "@/components/Visits";
import "./globals.css";

// Bricolage carries every statement the product makes; JetBrains carries every
// receipt underneath it. Since 24 October a third, on his pick of the
// Notebook: Caveat, a hand, for small side notes only - never for anything
// somebody has to read to use the product.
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

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["600", "700"],
});

// The old description ended "and nothing is recorded", which stopped being true
// when the record and the kept threads arrived. The call itself still is not.
// 19 September: rewritten to say what Xorics is in the words the landing uses
// - this is the line under the name in a search result.
const DESCRIPTION =
  "Say your coding doubt the way you'd tell a friend. Xorics turns it into a clear problem and puts you in a live voice room, with screen sharing, with someone who thinks about it differently.";

/**
 * Before the first paint: is there a stored session? `/` is drawn by the
 * server before anybody is known, so the HTML says what Xorics is to anything
 * that reads it without running it (ChatGPT, Claude, link previews, search
 * engines). The way in differs - SIGN IN and the sign-up form for a stranger,
 * OPEN XORICS for somebody signed in - so this marks the page and those parts
 * (`.who` inside `.landing-guess`) stay hidden until the session is read,
 * instead of flashing the wrong one. Only the key's presence is looked at,
 * never its contents.
 */
const SIGNED_IN_GUESS = `try{for(var i=0;i<localStorage.length;i++){if(/^sb-.+-auth-token$/.test(localStorage.key(i)||'')){document.documentElement.setAttribute('data-signed-in','');break}}}catch(e){}`;

/** Who the site is, for search engines: the name under the result, not the domain. */
const SITE_DATA = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Xorics",
  url: "https://xorics.com/",
  description: DESCRIPTION,
});

// metadataBase + openGraph so a link pasted into WhatsApp previews with the
// name rather than a bare URL - that is how the first users will arrive.
export const metadata: Metadata = {
  metadataBase: new URL("https://xorics.com"),
  title: "Xorics",
  description: DESCRIPTION,
  applicationName: "Xorics",
  openGraph: {
    siteName: "Xorics",
    title: "Xorics — Talk it through till it clicks",
    description: DESCRIPTION,
    url: "/",
    type: "website",
  },
  // The picture itself is `opengraph-image.tsx`; this asks for it large.
  twitter: {
    card: "summary_large_image",
    title: "Xorics — Talk it through till it clicks",
    description: DESCRIPTION,
  },
};

// `viewport-fit=cover` so the tab bar can sit under a phone's home indicator
// and pad itself by the safe area, instead of the browser leaving a band.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#13110e",
  // Dark, always (his rule, 24 Oct): no light version to fall back to.
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${jetbrains.variable} ${caveat.variable} h-full antialiased`}
      // SIGNED_IN_GUESS sets an attribute here before React hydrates.
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <script dangerouslySetInnerHTML={{ __html: SIGNED_IN_GUESS }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: SITE_DATA }} />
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
