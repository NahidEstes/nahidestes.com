import { Schema, model, models } from "mongoose";

const mediaAssetSchema = new Schema({
  name: { type: String, required: true, maxlength: 180 },
  contentType: { type: String, required: true, enum: ["image/webp"] },
  width: { type: Number, required: true }, height: { type: Number, required: true },
  bytes: { type: Number, required: true }, data: { type: Buffer, required: true, select: false },
  createdBy: { type: String, required: true, select: false },
}, { timestamps: true });
export const MediaAsset = models.MediaAsset || model("MediaAsset", mediaAssetSchema);
