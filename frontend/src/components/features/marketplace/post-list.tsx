"use client";
import {useEffect, useState} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {ArrowRight, Grid2X2, MapPin, Search, Truck} from 'lucide-react';
import {api, type MarketplacePost, type Page} from '@/lib/api';
import {marketplaceQuery, marketplaceTab, type MarketplaceKind} from '@/lib/marketplace-filters';
import {cn, categoryLabel} from '@/lib/utils';
import {Button, Card, EmptyState, ErrorNote, Input, LoadingBlock, Select} from '@/components/ui';
import {PostCard} from './post-card';

export function PostList() {
  const search = useSearchParams(); const query = search.toString(); const router = useRouter();
  const {kind, apiQuery} = marketplaceQuery(new URLSearchParams(query));
  const selectedCategory = search.get('category') || '';
  const [data, setData] = useState<Page<MarketplacePost> | null>(null);
  const [categories, setCategories] = useState<{key: string; label: string}[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(''); const [categoryError, setCategoryError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api.categories().then(value => {if (active) {setCategories(value); setCategoryError('');}})
      .catch(() => {if (active) setCategoryError('Category choices are unavailable. You can still search listings.');});
    return () => {active = false;};
  }, [retry]);
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    api.posts(apiQuery).then(value => {if (active) setData(value);})
      .catch(e => {if (active) setError(e.message);})
      .finally(() => {if (active) setLoading(false);});
    return () => {active = false;};
  }, [apiQuery, retry]);
  function filter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const params = new URLSearchParams(query); const form = new FormData(event.currentTarget);
    for (const key of ['q', 'category', 'locality']) {
      const value = String(form.get(key) || '').trim();
      if (value) params.set(key, value); else params.delete(key);
    }
    params.set('kind', kind); params.delete('page'); router.push('/marketplace?' + params.toString());
  }
  function paginate(page: number) {
    const params = new URLSearchParams(query); params.set('page', String(page)); router.push('/marketplace?' + params.toString());
  }
  return <div className="container-page py-7 sm:py-10 lg:pt-0">
    <section className="relative overflow-hidden lg:-mx-8 lg:rounded-b-2xl lg:border lg:border-border lg:bg-surface lg:px-10 lg:py-10">
      <Image src="/images/marketplace-warehouse.png" alt="" fill priority sizes="(min-width: 1024px) 1280px, 1px"
        className="hidden object-cover object-[center_54%] opacity-80 lg:block" />
      <div className="relative max-w-[600px]">
        <p className="eyebrow">Meerut business network</p>
        <h1 className="mt-2 max-w-[550px] text-[30px] font-semibold leading-[1.12] tracking-[-.035em] sm:text-[40px] lg:text-[44px]">Find your next<br /> business connection.</h1>
        <p className="mt-3 max-w-[560px] text-[15px] leading-6 text-muted sm:text-base">Local supply, demand and delivery — all businesses, all in Meerut.</p>
        <Link href="/marketplace/new?kind=demand" className="action-link !min-h-11 mt-4 w-full py-2.5 sm:w-auto">Post a requirement</Link>
      </div>
    </section>

    <div className="relative z-10 mt-4 lg:-mt-6 lg:rounded-2xl lg:border lg:border-border lg:bg-surface/95 lg:p-4 lg:backdrop-blur-md">
      <form onSubmit={filter} key={query} role="search" aria-label="Marketplace search" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:gap-3">
        <div className="relative min-w-0 sm:col-span-2 lg:col-span-1">
          <label className="sr-only" htmlFor="post-q">Search listings</label>
          <Search size={18} className="pointer-events-none absolute left-3.5 top-3.5 text-muted lg:top-4" aria-hidden />
          <Input id="post-q" name="q" defaultValue={search.get('q') || ''} maxLength={120} placeholder="Search products or services" enterKeyHint="search" className="!h-11 pl-11 pr-14 lg:!h-12 lg:pr-3" />
          <Button type="submit" size="sm" aria-label="Search" className="absolute right-0 top-0 w-11 lg:hidden"><ArrowRight size={18} aria-hidden /></Button>
        </div>
        <div className="relative min-w-0">
          <label className="sr-only" htmlFor="post-category">Category</label>
          <Grid2X2 size={17} className="pointer-events-none absolute left-3.5 top-3.5 text-muted lg:top-4" aria-hidden />
          <Select id="post-category" name="category" defaultValue={selectedCategory} className="!h-11 pl-10 lg:!h-12">
            <option value="">All categories</option>
            {selectedCategory && <option value={selectedCategory}>{categories.find(c => c.key === selectedCategory)?.label || categoryLabel(selectedCategory)}</option>}
            {categories.filter(c => c.key !== selectedCategory).map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </Select>
        </div>
        <div className="relative min-w-0">
          <label className="sr-only" htmlFor="post-locality">Locality</label>
          <MapPin size={18} className="pointer-events-none absolute left-3.5 top-3.5 text-muted lg:top-4" aria-hidden />
          <Input id="post-locality" name="locality" defaultValue={search.get('locality') || ''} maxLength={120} placeholder="Meerut · all localities" className="!h-11 pl-10 lg:!h-12" />
        </div>
        <Button type="submit" className="hidden lg:inline-flex lg:px-7">Search</Button>
      </form>
      {categoryError && <div className="mt-3"><ErrorNote>{categoryError}</ErrorNote><Button variant="ghost" onClick={() => setRetry(n => n+1)}>Retry category choices</Button></div>}
    </div>

    <nav aria-label="Listing kind" className="mb-5 mt-4 flex gap-2 border-b border-border sm:mt-6">
      {(['supply', 'demand', 'all'] as MarketplaceKind[]).map(value => <Link key={value} href={marketplaceTab(new URLSearchParams(query), value)}
        aria-current={kind === value ? 'page' : undefined}
        aria-label={value === 'all' ? 'All posts' : value === 'supply' ? 'Supply' : 'Demand'}
        className={cn('inline-flex min-h-11 items-center justify-center gap-1.5 border-b-2 px-3 text-sm font-medium transition-colors', value === 'all' && 'ml-auto', kind === value ? 'border-primary-500 text-primary-400' : 'border-transparent text-muted hover:text-white')}>
        {value === 'all' ? 'All posts' : value === 'supply' ? 'Supply' : 'Demand'}
        {kind === value && !loading && !error && data && <span aria-hidden className="rounded bg-white/5 px-1.5 text-[11px] text-muted">{new Intl.NumberFormat('en-IN',{notation:'compact',maximumFractionDigits:1}).format(data.total)}</span>}
      </Link>)}
    </nav>
    <ErrorNote>{error}</ErrorNote>
    {error ? <Button variant="outline" className="mt-4" onClick={() => setRetry(n => n+1)}>Retry marketplace</Button>
      : loading ? <LoadingBlock label="Finding local opportunities…" />
      : !data?.items.length ? <EmptyState title="No open posts yet." description="Try another filter, or share your own supply or demand. Public posts appear after business verification." action={<Link href="/register" className="action-link">Set up your business</Link>} />
      : <>
        <p role="status" className="sr-only">{data.total} open {data.total === 1 ? 'opportunity' : 'opportunities'}</p>
        <ul aria-label="Marketplace listings" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.items.map(post => <li key={post.id} className="min-w-0"><PostCard post={post} /></li>)}</ul>
        <nav aria-label="Marketplace pages" className="mt-7 flex items-center justify-between gap-3">
          <Button variant="outline" disabled={data.page <= 1} onClick={() => paginate(data.page-1)}>Previous</Button>
          <p className="text-sm text-muted">Page {data.page}</p>
          <Button variant="outline" disabled={data.page*data.page_size >= data.total} onClick={() => paginate(data.page+1)}>Next</Button>
        </nav>
      </>}
    <Card className="mt-7 flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:gap-4 sm:p-6">
      <div className="flex min-w-0 flex-1 items-start gap-4"><Truck size={32} strokeWidth={1.6} className="shrink-0 text-primary-400" aria-hidden />
        <div className="min-w-0"><h2 className="text-sm font-medium">Agree directly. Arrange local delivery.</h2><p className="mt-1 text-sm leading-6 text-muted">Negotiate on your terms and connect with local transporters across Meerut.</p></div>
      </div>
      <Link href="/logistics" className="ml-12 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-sm sm:ml-0">Explore logistics <ArrowRight size={16} aria-hidden /></Link>
    </Card>
  </div>;
}
