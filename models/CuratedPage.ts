import { Schema, model, models } from "mongoose";
const ref = new Schema({ type: { type: String, enum: ["posts", "places", "photography"] }, id: String }, { _id: false });
const schema = new Schema({ kind: { type: String, enum: ["topics", "destinations"], required: true }, title: String, slug: { type: String, required: true }, introduction: String, coverImage: String, imageAlt: String, status: { type: String, enum: ["draft", "published"], default: "draft" }, references: [ref], featuredReferences: [ref], taxonomy: { tags: [String], country: String, location: String }, deletedAt: { type: Date, default: null }, publishedSlugs: [String], version: { type: Number, default: 1 } }, { timestamps: true, autoIndex: false });
schema.index({ kind: 1, slug: 1 }, { unique: true }); schema.index({ kind: 1, status: 1, deletedAt: 1 });
export const CuratedPage = models.CuratedPage || model("CuratedPage", schema);
