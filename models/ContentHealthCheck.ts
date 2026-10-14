import { Schema, model, models } from "mongoose";
const schema = new Schema({ _id: String, checkedAt: Date, results: [Schema.Types.Mixed] }, { timestamps: true, autoIndex: false });
export const ContentHealthCheck = models.ContentHealthCheck || model("ContentHealthCheck", schema);
