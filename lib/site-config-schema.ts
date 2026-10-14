import { z } from "zod";
const text = (max: number) => z.string().trim().max(max);
const lines = z.array(text(500)).max(30).transform((values) => values.filter(Boolean));
export const serviceConfigSchema = z.object({ heading: text(180).default(""), introduction: text(2000).default(""), services: z.array(z.object({ title: text(120).min(2), description: text(2000), deliverables: lines.default([]) }).strict()).max(20).default([]), clientTypes: lines.default([]), projectTypes: lines.default([]), deliverables: lines.default([]), process: lines.default([]), availability: text(500).default(""), contactLabel: text(100).default("") }).strict();
export type ServiceConfig = z.infer<typeof serviceConfigSchema>;
export const emptyServiceConfig: ServiceConfig = serviceConfigSchema.parse({});
export function serviceConfig(value: unknown) { const parsed = serviceConfigSchema.safeParse(value || {}); return parsed.success ? parsed.data : emptyServiceConfig; }
export const caseStudyKeys = ["role", "problem", "goals", "approach", "decisions", "challenges", "outcome", "lessons"] as const;
export const caseStudySchema = z.object(Object.fromEntries(caseStudyKeys.map((key) => [key, text(10000).optional()])) as Record<typeof caseStudyKeys[number], z.ZodOptional<z.ZodString>>).strict();
export type CaseStudy = Partial<Record<typeof caseStudyKeys[number], string>>;
