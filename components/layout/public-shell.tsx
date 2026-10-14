import { Header } from "./header";
import { Footer } from "./footer";
import { getSettings } from "@/lib/data";
export async function PublicShell({ children, inner = true }: { children: React.ReactNode; inner?: boolean }) { const settings = await getSettings(); return <><Header inner={inner} siteTitle={settings.siteTitle} tagline={settings.tagline}/><main>{children}</main><Footer/></>; }
