import type { Schema } from "mongoose";
import { searchableFields } from "./search-core";
export const searchTextIndex = { searchText: "text", category: "text", tags: "text", country: "text", location: "text", technologies: "text" } as const;
export function attachSearchIndexes(schema: Schema) {
  schema.add({ searchText: String, searchTitle: String });
  // Index creation/replacement is an explicit setup step, never a production startup mutation.
  schema.set("autoIndex", false);
  schema.index(searchTextIndex, { name: "public_search_v1", default_language: "none" });
  schema.index({ status: 1, deletedAt: 1, searchTitle: 1 }, { name: "public_title_prefix_v1" });
  schema.index({ status: 1, deletedAt: 1, publishedAt: -1, _id: 1 });
  schema.pre("save", function () { Object.assign(this, searchableFields(this.toObject())); });
}
