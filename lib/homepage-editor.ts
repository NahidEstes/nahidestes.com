import type { ContentKind } from "@/types/content";
import type { HomepageConfig } from "@/lib/homepage-config";

export type HomepageSection = keyof HomepageConfig["sections"];
export type HomepageTab = "hero" | HomepageSection;
export type FeaturedSection = Exclude<HomepageSection, "about">;
export type PreviewItem = { id: string; type: ContentKind; title: string; slug: string; excerpt: string; image: string; imageAlt: string; category: string };
export type PreviewData = { siteTitle: string; biography: string; profileImage: string; automatic: Record<FeaturedSection, PreviewItem[]>; selected: PreviewItem[] };
export type MediaPhoto = { id: string; url: string; name: string; width: number; height: number; bytes: number };

export const homepageTabs: { key: HomepageTab; label: string; description: string }[] = [
  { key: "hero", label: "Hero", description: "Your cover photo, introduction and buttons." },
  { key: "work", label: "Selected Work", description: "Introduce your work and choose the projects to feature." },
  { key: "photography", label: "Photography", description: "Choose the photographs visitors see first." },
  { key: "places", label: "Places & Culture", description: "Highlight stories about places, people and culture." },
  { key: "journal", label: "Journal", description: "Choose which articles appear on the homepage." },
  { key: "about", label: "About", description: "Introduce the person behind the work." },
];
export const sectionTypes = { work: "projects", photography: "photography", places: "places", journal: "posts" } as const;
export const sectionLimits = { work: 2, photography: 4, places: 3, journal: 3 };
export const homepageDestinations = [
  { value: "#work", label: "Selected Work section" }, { value: "#photography", label: "Photography section" },
  { value: "#places", label: "Places & Culture section" }, { value: "#journal", label: "Journal section" },
  { value: "#about", label: "About section" }, { value: "/work", label: "Work page" },
  { value: "/photography", label: "Photography page" }, { value: "/journal", label: "Journal page" },
  { value: "/places-culture", label: "Places & Culture page" }, { value: "/about", label: "About page" },
  { value: "/contact", label: "Contact page" },
];
export function sectionSelection(section: HomepageConfig["sections"][HomepageSection]) {
  return section.selectionMode || (section.references.length ? "manual" : "automatic");
}
export function tabForHomepageField(path: string): HomepageTab {
  const section = path.split(".")[1];
  return path.startsWith("sections.") && homepageTabs.some((tab) => tab.key === section) ? section as HomepageSection : "hero";
}
export function homepageFieldId(path: string) { return `homepage-${path.replaceAll(".", "-")}`; }
export function moveFeatured<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return items;
  const next = [...items]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next;
}
