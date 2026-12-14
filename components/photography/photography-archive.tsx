import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Images, MapPin, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Highlight } from "@/components/search/search-result-card";
import { searchHref } from "@/lib/search-core";
import type { SearchResponse, SearchResult, SearchState } from "@/types/search";
import styles from "./photography-archive.module.css";

const archivePath = "/photography";
const resultsLink = `${archivePath}#collections`;

function CollectionCover({ collection, lead = false }: { collection: SearchResult; lead?: boolean }) {
  if (!collection.image) {
    return <span className={styles.imagePlaceholder}><Images size={28} aria-hidden="true"/> No cover photo</span>;
  }

  return (
    <Image
      src={collection.image}
      alt={collection.imageAlt}
      fill
      loading={lead ? "eager" : undefined}
      fetchPriority={lead ? "high" : undefined}
      sizes="(max-width: 720px) calc(100vw - 32px), (max-width: 1440px) 52vw, 750px"
    />
  );
}

function ArchiveFilters({ state, options, canClear }: {
  state: SearchState;
  options: SearchResponse["filterOptions"];
  canClear: boolean;
}) {
  function filterOptions(entries: string[], current: string) {
    return Array.from(new Set(current ? [...entries, current] : entries));
  }

  return (
    <form className={styles.filters} action={resultsLink} method="get" aria-label="Filter photography collections">
      {state.tag && <input type="hidden" name="tag" value={state.tag}/>}
      {state.country && <input type="hidden" name="country" value={state.country}/>}
      {state.limit !== 12 && <input type="hidden" name="limit" value={state.limit}/>}
      <label className={styles.query}>
        <span>Search collections</span>
        <span className={styles.queryInput}>
          <Search size={17} aria-hidden="true"/>
          <input type="search" name="q" defaultValue={state.q} maxLength={120} placeholder="A place or a subject…"/>
        </span>
      </label>
      <label>
        <span>Category</span>
        <select name="category" defaultValue={state.category}>
          <option value="">All categories</option>
          {filterOptions(options.categories, state.category).map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label>
        <span>Location</span>
        <select name="location" defaultValue={state.location}>
          <option value="">All locations</option>
          {filterOptions(options.locations, state.location).map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label>
        <span>Sort by</span>
        <select name="sort" defaultValue={state.sort}>
          <option value="curated">Curated order</option>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="relevance">Relevance</option>
        </select>
      </label>
      <button className={styles.apply} type="submit">Search <ArrowRight size={16} aria-hidden="true"/></button>
      {canClear && <Link href={resultsLink} className={styles.clear}>Clear search</Link>}
    </form>
  );
}

function CollectionCard({ collection, query }: { collection: SearchResult; query: string }) {
  return (
    <article className={styles.card}>
      <div className={styles.cardImage}><CollectionCover collection={collection}/></div>
      <div className={styles.cardBody}>
        <div className={styles.cardMeta}>
          {collection.category && <span className={styles.category}>{collection.category}</span>}
          {Boolean(collection.photoCount) && (
            <span className={styles.photoCount}><Images size={15} aria-hidden="true"/> {collection.photoCount} {collection.photoCount === 1 ? "photo" : "photos"}</span>
          )}
        </div>
        <div className={styles.cardTitle}>
          <h3><Link href={collection.url} className={styles.cardLink}><Highlight text={collection.title} query={query}/></Link></h3>
          <span className={styles.cardArrow}><ArrowUpRight size={21} aria-hidden="true"/></span>
        </div>
        {collection.excerpt && <p><Highlight text={collection.excerpt} query={query}/></p>}
        {collection.location && <span className={styles.location}><MapPin size={14} aria-hidden="true"/> {collection.location}</span>}
      </div>
    </article>
  );
}

export function PhotographyArchive({ state, response, error }: {
  state: SearchState;
  response: SearchResponse;
  error: string;
}) {
  const { results, filterOptions, pagination } = response;
  const filtered = Boolean(state.q || state.category || state.tag || state.location || state.country || state.sort !== "curated");
  const featured = !filtered && state.page === 1 ? results.find((result) => result.image) : undefined;
  const pageUrl = (page: number) => `${searchHref(state, { page }, archivePath)}#collections`;
  const resultCount = `${pagination.total} ${pagination.total === 1 ? "collection" : "collections"}`;

  return (
    <PublicShell>
      <section className={styles.hero} aria-labelledby="photography-title">
        <div className={`container ${styles.heroLayout} ${featured ? styles.heroWithImage : ""}`}>
          <div className={styles.introduction}>
            <div className="eyebrow">Photography</div>
            <h1 id="photography-title" className="display">Stories held <em>in a frame.</em></h1>
            <p>Collections of places, people and the details in between.</p>
            {featured && <a className={styles.browse} href="#collections">Browse collections <ArrowDown size={17} aria-hidden="true"/></a>}
          </div>
          {featured && (
            <Link href={featured.url} className={styles.feature} aria-labelledby="highlighted-collection">
              <CollectionCover collection={featured} lead/>
              <div className={styles.featureCaption}>
                <div>
                  {featured.category && <span className={styles.featureCategory}>{featured.category}</span>}
                  <p id="highlighted-collection">{featured.title}</p>
                </div>
                <span className={styles.featureArrow}><ArrowUpRight size={22} aria-hidden="true"/></span>
              </div>
            </Link>
          )}
        </div>
      </section>

      <section className={styles.archive} aria-labelledby="collections">
        <div className="container">
          <div className={styles.archiveHeading}>
            <h2 id="collections" tabIndex={-1} className="display">Collections</h2>
            <p role="status">{error ? "Collections unavailable" : <>{resultCount}{state.q && <> for “{state.q}”</>}</>}</p>
          </div>
          <ArchiveFilters key={searchHref(state, {}, archivePath)} state={state} options={filterOptions} canClear={filtered || Boolean(error)}/>
          {error ? (
            <div className={styles.empty} role="alert">
              <h3>Collections are unavailable</h3>
              <p>{error}</p>
              <a className={styles.emptyLink} href={pageUrl(state.page)}>Try again <ArrowRight size={16} aria-hidden="true"/></a>
            </div>
          ) : results.length ? (
            <div className={styles.grid}>
              {results.map((collection) => <CollectionCard key={collection.id} collection={collection} query={state.q}/>)}
            </div>
          ) : (
            <div className={styles.empty}>
              {filtered || state.page > 1 ? (
                <>
                  <h3>{filtered ? "No matching collections" : "No collections on this page"}</h3>
                  <p>{filtered ? "Try a different search or clear your filters." : "Return to the first page to browse the archive."}</p>
                  <Link className={styles.emptyLink} href={resultsLink}>See all collections <ArrowRight size={16} aria-hidden="true"/></Link>
                </>
              ) : <h3>No collections yet</h3>}
            </div>
          )}
          {!error && (pagination.hasPreviousPage || pagination.hasNextPage) && (
            <nav className={styles.pagination} aria-label="Collections pagination">
              {pagination.hasPreviousPage && <Link href={pageUrl(state.page - 1)}><ArrowLeft size={16} aria-hidden="true"/> Previous</Link>}
              <span>Page {state.page} of {pagination.totalPages}</span>
              {pagination.hasNextPage && <Link href={pageUrl(state.page + 1)}>Next <ArrowRight size={16} aria-hidden="true"/></Link>}
            </nav>
          )}
          {!error && state.page === 50 && pagination.totalPages > 50 && <p className={styles.paginationHint}>Refine your search to see more specific results.</p>}
        </div>
      </section>
    </PublicShell>
  );
}
