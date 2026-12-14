# Nahid Estes

A full-stack editorial portfolio, photography archive, travel journal and content studio built with Next.js 16, TypeScript, Tailwind CSS, MongoDB and Auth.js.

## What is included

- Responsive editorial homepage matching the supplied warm ivory, deep olive and muted-gold art direction
- Dynamic work, photography, journal and places-and-culture archives with category filters, pagination links and search
- Dynamic detail pages with related stories, social sharing, canonical metadata and JSON-LD
- Credentials-protected admin studio with content lists, create/edit/delete workflows, draft/published/scheduled states and TipTap editing
- Validated newsletter and contact forms with rate limiting and MongoDB persistence
- Mongoose models and indexes for users, posts, projects, galleries, place stories, categories, subscribers, messages and site settings
- Sitemap, robots rules, RSS, Open Graph image, custom icon, loading/error/404 states and seed content

The public site falls back to realistic sample content when MongoDB is not configured, so the interface can be previewed before connecting services. Writes require MongoDB.

changes due records from `scheduled` to `published`. The schema and editor already capture `scheduledAt`/publication dates; the scheduling worker is intentionally deployment-specific.

Remote sample imagery uses Unsplash URLs. Replace these with image URLs you are licensed to use before launch, including descriptive alt text and appropriate image rights/credits.
