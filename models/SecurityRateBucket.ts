import { Schema, model, models } from "mongoose";
const schema = new Schema({ _id: String, count: Number, expiresAt: Date }, { autoIndex: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const SecurityRateBucket = models.SecurityRateBucket || model("SecurityRateBucket", schema);
