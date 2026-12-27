import "@fontsource/barlow/400.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/600.css";
import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "AgentQA Lab",
  description: "Tests an AI assistant on 100 cases and decides whether a new version can ship.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          <Link className="brand" href="/">AgentQA Lab</Link>
          <nav aria-label="Main">
            <Link href="/">Results</Link>
            <Link href="/try">Try the assistant</Link>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer>
          The academy, its students and their data are fictional.
        </footer>
      </body>
    </html>
  );
}
