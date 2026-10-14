import Link from "next/link";
import { Mail } from "lucide-react";
import { NewsletterForm } from "@/components/ui/newsletter-form";
import { getSettings } from "@/lib/data";
import { publicSettings } from "@/lib/public-settings";

export async function Footer() { const settings = publicSettings(await getSettings()); return <footer className="site-footer"><div className="container">
  <div className="footer-top"><div className="footer-brand"><div className="brand">{settings.siteTitle.toUpperCase()}</div><p>{settings.tagline}</p></div>
    <NewsletterForm/><div className="socials">{Object.entries(settings.socialLinks).filter(([, href]) => href).map(([network, href]) => <a key={network} href={href} target="_blank" rel="noopener noreferrer" aria-label={network}>{network.slice(0, 2).toUpperCase()}</a>)}{settings.email && <a href={`mailto:${settings.email}`} aria-label="Email"><Mail size={17}/></a>}</div></div>
  <div className="footer-bottom"><span>© {new Date().getFullYear()} {settings.siteTitle}. All rights reserved.</span><nav className="footer-nav" aria-label="Footer navigation"><Link href="/">Home</Link><Link href="/work">Work</Link><Link href="/photography">Photography</Link><Link href="/journal">Journal</Link><Link href="/saved">Saved stories</Link><Link href="/work-with-me">Work with me</Link><Link href="/about">About</Link><Link href="/contact">Contact</Link></nav></div>
  </div></footer>; }
