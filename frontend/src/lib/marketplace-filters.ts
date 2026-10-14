export type MarketplaceKind = 'supply' | 'demand' | 'all';

export function marketplaceQuery(search: URLSearchParams): {kind: MarketplaceKind; apiQuery: string} {
  const value = search.get('kind');
  const kind = value === 'demand' || value === 'all' ? value : 'supply';
  const params = new URLSearchParams(search);
  if (kind === 'all') params.delete('kind');
  else params.set('kind', kind);
  return {kind, apiQuery: params.toString()};
}

export function marketplaceTab(search: URLSearchParams, kind: MarketplaceKind): string {
  const params = new URLSearchParams(search);
  params.set('kind', kind); params.delete('page');
  return `/marketplace?${params}`;
}
