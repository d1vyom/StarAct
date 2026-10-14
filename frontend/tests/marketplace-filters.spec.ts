import {test,expect} from '@playwright/test';

test('marketplace defaults to Supply and All posts never sends an invalid API kind',async()=>{
  const {marketplaceQuery}=await import('../src/lib/marketplace-filters');
  expect(marketplaceQuery(new URLSearchParams()).kind).toBe('supply');
  expect(new URLSearchParams(marketplaceQuery(new URLSearchParams()).apiQuery).get('kind')).toBe('supply');
  const all=marketplaceQuery(new URLSearchParams('kind=all&q=boxes&business_id=7'));
  expect(all.kind).toBe('all');expect(new URLSearchParams(all.apiQuery).has('kind')).toBe(false);
  expect(new URLSearchParams(all.apiQuery).get('q')).toBe('boxes');expect(new URLSearchParams(all.apiQuery).get('business_id')).toBe('7');
});

test('kind navigation resets page while preserving search category locality and business scope',async()=>{
  const {marketplaceTab}=await import('../src/lib/marketplace-filters');
  const input=new URLSearchParams('kind=supply&page=3&q=paper&category=general&locality=Meerut&business_id=7');
  const next=new URL(marketplaceTab(input,'demand'),'https://staract.test');
  expect(next.pathname).toBe('/marketplace');expect(next.searchParams.get('kind')).toBe('demand');
  expect(next.searchParams.has('page')).toBe(false);
  for(const key of ['q','category','locality','business_id'])expect(next.searchParams.get(key)).toBe(input.get(key));
  expect(input.get('page')).toBe('3');
});
