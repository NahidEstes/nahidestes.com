import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { SearchControls } from "./search-controls";
import { SearchResultCard } from "./search-result-card";
import { emptySearchResponse, parseSearchParams, searchHref, searchKinds } from "@/lib/search-core";
import { searchPublicContent } from "@/lib/search";
import { searchLabels, type SearchState } from "@/types/search";
export async function PublicSearchPage({ params, photography = false }: { params: Record<string, string | string[] | undefined>; photography?: boolean }) {
  const url = new URLSearchParams(); for (const [key, value] of Object.entries(params)) { if (typeof value === "string") url.set(key, value); else if (Array.isArray(value)) for (const entry of value) url.append(key, entry); }
  if (photography) { url.set("type", "photography"); if (!url.has("sort")) url.set("sort", "curated"); }
  let state: SearchState; let error = "";
  try { state = parseSearchParams(url); } catch { state = parseSearchParams(new URLSearchParams(photography ? "type=photography&sort=curated" : "")); error = "These search parameters are invalid. Clear the search or use a shorter query."; }
  let response = emptySearchResponse(state); if (!error) { try { response = await searchPublicContent(state); } catch { error = "The archive is temporarily unavailable. Please try again shortly."; } }
  const path = photography ? "/photography" : "/search";
  return <PublicShell><section className="inner-hero"><div className="container"><div className="eyebrow">{photography ? "Photography" : "Search"}</div><h1 className="display">{photography ? "Stories held in a frame" : "Find a story"}</h1><p>{photography ? "Curated collections of photographs, places and everyday details." : "Explore the journal, places & culture, photography and selected work."}</p><SearchControls state={state} options={response.filterOptions} archive={photography}/></div></section><section className="archive"><div className="container">
    {!photography && <nav className="filter-row search-tabs" aria-label="Search content types">{(["all", ...searchKinds] as const).map((type) => <Link key={type} className={`filter ${state.type === type ? "is-selected" : ""}`} aria-current={state.type === type ? "page" : undefined} href={searchHref(state, { type, page: 1 })}>{searchLabels[type]}{!error && <small> {type === "all" ? Object.values(response.typeCounts).reduce((a, b) => a + b, 0) : response.typeCounts[type]}</small>}</Link>)}</nav>}
    <p className="search-result-status" role="status" aria-live="polite">{error ? "Search unavailable" : `${response.pagination.total} ${photography ? "collections" : "results"}${state.q ? ` for “${state.q}”` : " in the archive"}`}</p>
    {error ? <div className="empty" role="alert"><p>{error}</p><a className="text-link" href={searchHref(state, {}, path)}>Try again</a> <Link className="text-link" href={path}>Clear search</Link></div> : response.results.length ? <div className="archive-grid search-result-grid">{response.results.map((result, index) => <SearchResultCard key={`${result.type}:${result.id}`} result={result} query={state.q} collection={photography} eager={index < 3}/>)}</div> : <div className="empty"><h2>No matches yet</h2><p>Try a broader phrase or remove a filter. You can also explore the <Link href="/journal">journal</Link> or <Link href="/photography">photography collections</Link>.</p></div>}
    {!error && response.pagination.total > 0 && <nav className="filter-row search-pagination" aria-label="Results pagination">{response.pagination.hasPreviousPage && <Link className="filter" href={searchHref(state, { page: state.page - 1 }, path)}>← Previous</Link>}<span>Page {state.page} of {response.pagination.totalPages}</span>{response.pagination.hasNextPage && <Link className="filter" href={searchHref(state, { page: state.page + 1 }, path)}>Next →</Link>}{state.page === 50 && response.pagination.totalPages > 50 && <p>Refine your search to see more specific results.</p>}</nav>}
  </div></section></PublicShell>;
}
