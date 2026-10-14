import type { Db } from "mongodb";
import { searchableFields } from "../lib/search-core";
import { searchTextIndex } from "../lib/search-indexes";
export const testImage = "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1600&q=80";
export const testCollectionNames = ["posts", "placestories", "photographygalleries", "projects"];
export async function prepareSearchFixtures(db: Db) {
  for (const [kind, name] of testCollectionNames.entries()) {
    const collection = db.collection(name);
    const rows = Array.from({ length: 12 }, (_, index) => {
      const record = { title: index ? `Fixture ${kind} story ${index}` : "Fixture", slug: `qa-fixture-${kind}-${index}`, excerpt: "Fixture searchable description for safe automated verification.", content: "<p>QA-only introduction.</p>", featuredImage: testImage, imageAlt: "Test landscape", category: index % 2 ? "Test category" : "Other category", tags: ["fixture"], location: kind === 2 ? "Test location" : "", country: kind === 2 ? "Test country" : "", technologies: kind === 3 ? ["TypeScript"] : [], status: index === 9 ? "draft" : index === 10 ? "scheduled" : "published", deletedAt: index === 11 ? new Date() : null, publishedAt: new Date(Date.UTC(2025, kind, index + 1)), version: 1, gallery: kind === 2 ? [{ id: "qa-photo-1", url: testImage, alt: "Test landscape", caption: "Fixture photo caption", width: 1600, height: 1067, location: "Test location", credit: "Test credit", order: 0 }, { id: "qa-photo-2", url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1000&q=80", alt: "Test architecture", width: 1000, height: 1500, order: 1 }] : [], photoSchemaVersion: kind === 2 ? 1 : undefined, email: "PRIVATE_SENTINEL", moderationNote: "PRIVATE_SENTINEL" };
      return { ...record, ...searchableFields(record) };
    });
    await collection.insertMany(rows);
    await collection.createIndex(searchTextIndex, { name: "public_search_v1", default_language: "none" });
    await collection.createIndex({ status: 1, deletedAt: 1, searchTitle: 1 }, { name: "public_title_prefix_v1" });
    await collection.createIndex({ status: 1, deletedAt: 1, publishedAt: -1, _id: 1 });
  }
}
