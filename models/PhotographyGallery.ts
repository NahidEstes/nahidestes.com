import { Schema, model, models } from "mongoose";
import { attachSearchIndexes } from "@/lib/search-indexes";

const photographySchema = new Schema({ title: { type: String, required: true }, slug: { type: String, required: true, unique: true, index: true }, description: String, excerpt: String, content: String, category: { type: String, index: true }, tags: [String], location: String, coverImage: String, featuredImage: String, imageAlt: String, featuredImageCaption: String, featuredImageWidth: Number, featuredImageHeight: Number, featuredImageDecorative: Boolean, images: [{ url: String, alt: String, caption: String, width: Number, height: Number, decorative: Boolean }], gallery: [Schema.Types.Mixed], capturedAt: Date, publishedAt: Date, scheduledAt: Date, publishingRetryAt: Date, publishedSlugs: [String], status: { type: String, enum: ["draft", "published", "scheduled"], default: "draft", index: true }, isFeatured: { type: Boolean, default: false }, seoTitle: String, seoDescription: String, ogImage: String, ogImageAlt: String, ogImageCaption: String, ogImageWidth: Number, ogImageHeight: Number, ogImageDecorative: Boolean, deletedAt: { type: Date, default: null, index: true }, version: { type: Number, default: 1 } }, { timestamps: true });
photographySchema.add({ country: String, journeyEnd: Date, order: { type: Number, default: 0 }, photoSchemaVersion: Number, relatedArticles: [{ type: { type: String, enum: ["posts", "places"] }, id: { type: Schema.Types.ObjectId }, _id: false }] });
// Read legacy arrays when present, but do not create a second array on new collections.
photographySchema.path("images").default(undefined);
photographySchema.index({ status: 1, deletedAt: 1, order: 1, publishedAt: -1 });
attachSearchIndexes(photographySchema);
export const PhotographyGallery = models.PhotographyGallery || model("PhotographyGallery", photographySchema);
