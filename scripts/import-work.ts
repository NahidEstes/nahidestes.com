import "dotenv/config";
import { loadEnvConfig } from "@next/env";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { workProjects } from "@/lib/work-projects";
import { Project } from "@/models/Project";

loadEnvConfig(process.cwd());
async function main() {
  if (!await connectDB()) throw new Error("Configure MONGODB_URI before importing portfolio entries.");
  let added = 0;
  for (const item of workProjects) {
    // Existing edits, drafts and deleted records are deliberately preserved.
    if (await Project.exists({ $or: [{ slug: item.slug }, { publishedSlugs: item.slug }] })) continue;
    await Project.create({ ...item, publishedSlugs: [item.slug] });
    added++;
  }
  console.log(`Added ${added} project entries. Existing records were preserved.`);
}
main().catch(() => { console.error("Portfolio import failed. Check database configuration and availability."); process.exitCode = 1; }).finally(() => mongoose.disconnect());
