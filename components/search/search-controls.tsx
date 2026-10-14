"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { SearchResponse, SearchState } from "@/types/search";
export function SearchControls({ state, options, archive = false }: { state: SearchState; options: SearchResponse["filterOptions"]; archive?: boolean }) {
  const router = useRouter(); const [pending, startTransition] = useTransition(); const path = archive ? "/photography" : "/search";
  const dropdown = (name: "category" | "location" | "country" | "technology", label: string, entries: string[]) => <label>{label}<select name={name} defaultValue={state[name]}><option value="">All {label.toLowerCase()}</option>{[...new Set([...entries, ...(state[name] ? [state[name]] : [])])].map((value) => <option key={value}>{value}</option>)}</select></label>;
  return <form key={JSON.stringify(state)} action={path} className="advanced-search-form" aria-busy={pending} onSubmit={(event) => { event.preventDefault(); const params = new URLSearchParams(); for (const [key, value] of new FormData(event.currentTarget)) if (String(value).trim()) params.set(key, String(value)); params.delete("page"); startTransition(() => router.push(`${path}?${params}`, { scroll: false })); }}>
    {!archive && <input type="hidden" name="type" value={state.type}/>}
    <div className="advanced-search-input"><label htmlFor="public-search-query">{archive ? "Search collections" : "Search the archive"}</label><div><input id="public-search-query" name="q" type="search" maxLength={120} defaultValue={state.q} placeholder="A story, place, idea…"/><button className="button dark" type="submit">{pending ? "Searching…" : "Search"}</button><Link className="text-link" href={path}>Clear search</Link></div></div>
    <div className="search-filter-controls">{dropdown("category", "Category", options.categories)}{!archive && <label>Tag<input name="tag" maxLength={80} defaultValue={state.tag} placeholder="Any tag"/></label>}{(state.type === "photography" || state.type === "places") && <>{dropdown("location", "Location", options.locations)}{!archive && dropdown("country", "Country", options.countries)}</>}{state.type === "projects" && dropdown("technology", "Technology", options.technologies)}<label>Sort<select name="sort" defaultValue={state.sort}><option value="relevance">Relevance</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option>{state.type === "photography" && <option value="curated">Curated order</option>}</select></label></div>
    <span className="sr-only" role="status" aria-live="polite">{pending ? "Loading search results" : ""}</span>
  </form>;
}
