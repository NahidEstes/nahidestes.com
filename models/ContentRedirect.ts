import { Schema, model, models } from "mongoose";
// The source path is the MongoDB primary key, so duplicates are impossible even
// before optional secondary indexes are explicitly installed.
const schema = new Schema({ _id: String, targetType: { type: String, enum: ["posts", "places", "projects", "photography", "topics", "destinations"], required: true }, targetId: { type: String, required: true }, toPath: String, enabled: { type: Boolean, default: true }, automatic: { type: Boolean, default: false } }, { timestamps: true, autoIndex: false });
export const ContentRedirect = models.ContentRedirect || model("ContentRedirect", schema);
