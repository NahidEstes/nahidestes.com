import type { ContentItem } from "@/types/content";
import { workProjects } from "@/lib/work-projects";

export type StoryIcon = "cart" | "kitchen" | "bag" | "items" | "restock" | "search" | "fulfil" | "calendar" | "timer" | "progress";
type StoryTemplate = {
  name: string;
  platform: string;
  role: string;
  solutionTitle: string;
  imageNote: string;
  decisionTitles: string[];
  steps: { title: string; description: string; icon: StoryIcon }[];
};

const templates: Record<string, StoryTemplate> = {
  "dune-and-grills": {
    name: "Dune & Grills", platform: "Web application", role: "Product design & full-stack development",
    solutionTitle: "Connecting the experience", imageNote: "Customer website · Interface snapshot",
    decisionTitles: ["Payment and fulfilment", "Current prices, every time", "Recovery by design"],
    steps: [
      { title: "Customer order", description: "Explore the menu, customise a meal and place an order.", icon: "cart" },
      { title: "Kitchen preparation", description: "Follow a shared queue from acceptance to ready.", icon: "kitchen" },
      { title: "Handover", description: "Coordinate pickup or delivery with clear order states.", icon: "bag" },
    ],
  },
  homely: {
    name: "Homely", platform: "Web + Android", role: "Product design · Web & mobile development",
    solutionTitle: "A shared picture of home", imageNote: "Shopping component · Sample data preview",
    decisionTitles: ["Private by default", "One household, shared data", "Everyday actions first"],
    steps: [
      { title: "Add & organise", description: "Record household items and find what is already at home.", icon: "items" },
      { title: "Use & restock", description: "Keep item records current as household supplies change.", icon: "restock" },
      { title: "Shop together", description: "Turn shopping needs into a shared, practical list.", icon: "cart" },
    ],
  },
  "grocery-ecommerce": {
    name: "Grocery Ecommerce", platform: "Bilingual web storefront", role: "Storefront design & full-stack development",
    solutionTitle: "From discovery to fulfilment", imageNote: "FreshCart storefront · Local demo",
    decisionTitles: ["Built for repeat shopping", "A configurable store", "Clear demo boundaries"],
    steps: [
      { title: "Find the essentials", description: "Browse, search and filter products in বাংলা or English.", icon: "search" },
      { title: "Build a basket", description: "Use favourites, shopping lists and guest or account checkout.", icon: "cart" },
      { title: "Manage & fulfil", description: "Give merchants tools for stock, orders and delivery settings.", icon: "fulfil" },
    ],
  },
  "steady-routine-app": {
    name: "Steady", platform: "Android application", role: "Product design & mobile development",
    solutionTitle: "Small actions, steady progress", imageNote: "Modern Today · Sample browser preview",
    decisionTitles: ["Local data, explicit backups", "Plans and progress", "Make the next action easy"],
    steps: [
      { title: "Plan your day", description: "Create habits and routines with flexible repeat schedules.", icon: "calendar" },
      { title: "Take the next step", description: "Record a quick action or begin a focused session.", icon: "timer" },
      { title: "See your progress", description: "Review daily completion and the history behind it.", icon: "progress" },
    ],
  },
};

export function getWorkStory(item: ContentItem) {
  const template = templates[item.slug];
  const paragraphs = (item.caseStudy?.decisions || "").split(/\n+/).map((text) => text.trim()).filter(Boolean);
  const original = workProjects.find((project) => project.slug === item.slug);
  const useAuthoredTitles = item.caseStudy?.decisions === original?.caseStudy?.decisions && paragraphs.length === template?.decisionTitles.length;
  return {
    name: item.slug === "steady-routine-app" && item.title === "Steady — Routine App" ? template.name : item.title,
    platform: template?.platform || item.category,
    role: item.caseStudy?.role || template?.role || "",
    roleSummary: item.caseStudy?.role || template?.role || "",
    solutionTitle: template?.solutionTitle || "The approach",
    imageNote: template?.imageNote || "Project interface",
    steps: template?.steps || [],
    decisions: paragraphs.map((text, index) => ({
      title: useAuthoredTitles ? template.decisionTitles[index] : paragraphs.length === 1 ? "Design decisions" : `Decision ${String(index + 1).padStart(2, "0")}`,
      text,
    })),
  };
}
