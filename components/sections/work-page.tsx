import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { ContentCard } from "@/components/ui/content-card";
import { getWorkProjects } from "@/lib/data";

export async function WorkPage({ searchParams }: { searchParams: Promise<{ category?: string; tag?: string; page?: string }> }) {
  const [params, projects] = await Promise.all([searchParams, getWorkProjects()]);
  const filtered = projects.filter((item) => (!params.category || item.category === params.category) && (!params.tag || item.tags.includes(params.tag)));
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit = 12;
  const items = filtered.slice((page - 1) * limit, page * limit);
  const pageHref = (value: number) => {
    const query = new URLSearchParams();
    if (params.category) query.set("category", params.category);
    if (params.tag) query.set("tag", params.tag);
    query.set("page", String(value));
    return `/work?${query}`;
  };

  return <PublicShell>
    <section className="inner-hero work-intro"><div className="container">
      <div className="eyebrow">Selected Work</div>
      <h1 className="display">Built for the way<br/>people live & work.</h1>
      <div className="work-intro-bottom"><p>From restaurant operations to everyday routines, I design and build useful digital products. A closer look at the thinking, the details and the work behind them.</p><span className="work-count">{String(projects.length).padStart(2, "0")} projects<span>Web · Mobile · Product design</span></span></div>
    </div></section>
    <section className="work-collection" aria-label="Selected projects"><div className="container">
      {(params.category || params.tag) && <div className="work-filter-summary"><p>Showing {params.category || params.tag}</p><Link className="text-link" href="/work">All projects</Link></div>}
      {projects.length > 6 && <nav className="filter-row" aria-label="Filter projects by category"><Link className="filter" href="/work" aria-current={!params.category && !params.tag ? "page" : undefined}>All</Link>{[...new Set(projects.map((item) => item.category))].map((category) => <Link className="filter" href={`/work?category=${encodeURIComponent(category)}`} aria-current={params.category === category ? "page" : undefined} key={category}>{category}</Link>)}</nav>}
      {items.length ? <div className="work-grid">{items.map((item, index) => <ContentCard item={item} basePath="/work" index={(page - 1) * limit + index} key={item.slug}/>)}</div> : <div className="empty"><p>No projects match this selection.</p><Link className="text-link" href="/work">Explore all projects</Link></div>}
      {(page > 1 || filtered.length > page * limit) && <nav className="work-pagination" aria-label="Project pages">{page > 1 && <Link className="filter" href={pageHref(page - 1)}>← Previous</Link>}{filtered.length > page * limit && <Link className="filter" href={pageHref(page + 1)}>Next →</Link>}</nav>}
    </div></section>
    <section className="work-contact"><div className="container"><div><div className="eyebrow">Have something in mind?</div><h2 className="display">Let’s make it useful.</h2><p>A website, an app, or a better way to get something done.</p></div><Link className="button dark" href="/contact?inquiryType=project">Discuss your project →</Link></div></section>
  </PublicShell>;
}
