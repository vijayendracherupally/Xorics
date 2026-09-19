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
// 19 September: rewritten to say what Xorics is in the words the landing uses
// - this is the line under the name in a search result.
const DESCRIPTION =
  "Say your coding doubt out loud. Xorics turns it into a clear problem and puts you in a live voice room, with screen sharing, with someone who thinks differently. Calls are never recorded.";

/**
 * Before the first paint: is there a stored session? `/` draws the landing
 * while that is unknown, so the HTML says what Xorics is to anything that
 * reads it without running it (ChatGPT, Claude, link previews, a search
 * engine's first pass). Somebody signed in must not see it flash on their way
 * to Home, so this marks the page and `.landing-guess` stays hidden under the
 * mark until the session is read. Only the key's presence is looked at, never
 * its contents. A stale key costs a signed-out visitor nothing but the moment
 * the session read takes.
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
    title: "Xorics — Thinking alone cancels out",
    description: DESCRIPTION,
    url: "/",
    type: "website",
  },
  // The picture itself is `opengraph-image.tsx`; this asks for it large.
  twitter: {
    card: "summary_large_image",
    title: "Xorics — Thinking alone cancels out",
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
