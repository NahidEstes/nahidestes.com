import { Schema, model, models } from "mongoose";
const schema = new Schema({ _id: String, owner: String, leaseUntil: Date, lastRun: Schema.Types.Mixed }, { timestamps: true, autoIndex: false });
export const PublishingJob = models.PublishingJob || model("PublishingJob", schema);
