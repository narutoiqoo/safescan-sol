export type Holder = { address: string; percentage: number; balance?: string };
export type TokenReport = {
  address: string; name: string; symbol: string; image?: string | null; score: number; verdict: 'Safe' | 'Caution' | 'Risky';
  price: number | null; marketCap: number | null; volume24h: number | null; priceChange24h: number | null;
  liquidity: number | null; poolsCount: number; ageDays: number | null; holdersCount: number | null;
  topHolders: Holder[]; top10Share: number | null; liquidityLock: 'Verified locked' | 'Removable / unlocked' | 'Unverified';
  flags: { level: 'high' | 'medium' | 'low'; title: string; detail: string }[];
  source: string; updatedAt: string;
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v); return Number.isFinite(n) ? n : null;
};
const first = (...values: unknown[]) => values.find(v => v !== null && v !== undefined && v !== '');
const attrs = (x: any) => x?.attributes ?? x ?? {};
const usd = (v: number | null) => v === null ? null : v;
const imageUrl = (...values: any[]): string | null => {
  for (const value of values) {
    if (typeof value === 'string' && /^https?:\/\//i.test(value)) return value;
    if (value && typeof value === 'object') {
      for (const key of ['url','src','thumb','small','large','original','image_url']) {
        const nested = value[key];
        if (typeof nested === 'string' && /^https?:\/\//i.test(nested)) return nested;
      }
    }
  }
  return null;
};

export function buildReport(address: string, tokenRaw: any, poolsRaw: any, holdersRaw: any, infoRaw: any): TokenReport {
  const token = attrs(tokenRaw?.data);
  const tokenInfo = attrs(infoRaw?.data);
  const poolItems: any[] = Array.isArray(poolsRaw?.data) ? poolsRaw.data : [];
  const pools = poolItems.map(attrs);
  const primary = [...pools].sort((a,b) => (num(b.reserve_in_usd) ?? 0) - (num(a.reserve_in_usd) ?? 0))[0] ?? {};
  const price = num(first(token.price_usd, primary.base_token_price_usd, primary.quote_token_price_usd));
  const marketCap = num(first(token.market_cap_usd, primary.market_cap_usd, token.fdv_usd, primary.fdv_usd));
  const volume = num(first(token.volume_usd?.h24, primary.volume_usd?.h24));
  const change = num(first(token.price_change_percentage?.h24, primary.price_change_percentage?.h24));
  const liquidity = num(first(token.total_reserve_in_usd, primary.reserve_in_usd));
  const poolDates = pools.map(p => p.pool_created_at).filter(Boolean).map((d:any) => new Date(String(d)).getTime()).filter((d:number) => Number.isFinite(d));
  const earliestPoolDate = poolDates.length ? new Date(Math.min(...poolDates)).toISOString() : null;
  const created = first(tokenInfo.created_at, tokenInfo.creation_date, token.pool_created_at, earliestPoolDate);
  const ageDays = created ? Math.max(0, (Date.now() - new Date(String(created)).getTime()) / 86400000) : null;

  const rawHolders = holdersRaw?.data?.attributes?.holders ?? holdersRaw?.data?.attributes?.top_holders ?? holdersRaw?.data ?? [];
  const holderArray: any[] = Array.isArray(rawHolders) ? rawHolders : [];
  const topHolders: Holder[] = holderArray.slice(0,10).map((h:any, i:number) => {
    const a = attrs(h);
    const percentage = num(first(a.percentage, a.share_percentage, a.percent, a.supply_percentage)) ?? 0;
    return { address: String(first(a.address, a.wallet_address, a.owner, a.token_account, `Holder ${i+1}`)), percentage, balance: first(a.balance, a.amount) ? String(first(a.balance, a.amount)) : undefined };
  });
  const top10Share = topHolders.length ? topHolders.reduce((s,h)=>s+h.percentage,0) : null;
  const holdersCount = num(first(token.holders_count, token.holder_count, tokenInfo.holders?.count, tokenInfo.holders_count, tokenInfo.holder_count, holdersRaw?.data?.attributes?.total_holders));
  const name = String(first(token.name, tokenInfo.name, primary.name, 'Unknown token'));
  const symbol = String(first(token.symbol, tokenInfo.symbol, primary.symbol, 'TOKEN')).toUpperCase();

  const flags: TokenReport['flags'] = [];
  if (top10Share !== null && top10Share >= 50) flags.push({level:'high',title:'Supply is highly concentrated',detail:`The top 10 reported holders control ${top10Share.toFixed(1)}% of supply.`});
  else if (top10Share !== null && top10Share >= 25) flags.push({level:'medium',title:'Holder concentration deserves attention',detail:`The top 10 reported holders control ${top10Share.toFixed(1)}% of supply.`});
  if (liquidity !== null && liquidity < 10000) flags.push({level:'high',title:'Very low liquidity',detail:`Reported pool liquidity is ${formatUsd(liquidity)}, which may mean high slippage and exit difficulty.`});
  else if (liquidity !== null && liquidity < 50000) flags.push({level:'medium',title:'Liquidity is relatively thin',detail:`Reported pool liquidity is ${formatUsd(liquidity)}.`});
  if (ageDays !== null && ageDays < 1) flags.push({level:'high',title:'Very recently created pool',detail:'The oldest pool returned for this token is less than one day old.'});
  else if (ageDays !== null && ageDays < 7) flags.push({level:'medium',title:'Newly created pool',detail:`The oldest pool returned is about ${ageDays.toFixed(1)} days old.`});
  if (volume !== null && liquidity !== null && liquidity > 0 && volume / liquidity > 10) flags.push({level:'medium',title:'Unusually high volume relative to liquidity',detail:'This ratio can occur naturally, but may also reflect volatile or inorganic activity. Review trades before relying on it.'});
  if (pools.length <= 1) flags.push({level:'medium',title:'Limited pool coverage',detail:'CoinGecko returned one or no pools. Limited pool coverage can make trading and price discovery fragile.'});
  if (topHolders.length === 0) flags.push({level:'medium',title:'Holder breakdown unavailable',detail:'CoinGecko did not return holder records for this token. Holder concentration could not be assessed.'});
  if (liquidity !== null) flags.push({level:'low',title:'Liquidity lock not verified',detail:'The available pool data does not prove that liquidity tokens are locked or burned. Treat lock status as unverified.'});
  if (!flags.length) flags.push({level:'low',title:'No major automated flags found',detail:'This is not proof of safety. Review the token authority, contract behaviour and liquidity ownership independently.'});

  let score = 100;
  for (const f of flags) score -= f.level === 'high' ? 28 : f.level === 'medium' ? 12 : 0;
  if (top10Share === null) score -= 10;
  if (liquidity === null) score -= 12;
  if (ageDays === null) score -= 6;
  score = Math.max(0, Math.min(100, score));
  const verdict = score >= 75 ? 'Safe' : score >= 45 ? 'Caution' : 'Risky';
  return { address, name, symbol, image: imageUrl(tokenInfo.image, tokenInfo.image_url, token.image_url, token.logo, tokenInfo.logo, tokenInfo.links?.image, primary.base_token?.image_url, primary.quote_token?.image_url), score, verdict,
    price: usd(price), marketCap: usd(marketCap), volume24h: usd(volume), priceChange24h: change, liquidity: usd(liquidity),
    poolsCount: pools.length, ageDays, holdersCount, topHolders, top10Share, liquidityLock:'Unverified', flags, source:'CoinGecko Onchain API', updatedAt:new Date().toISOString() };
}
export function formatUsd(v: number | null): string { if (v === null) return '—'; return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:Math.abs(v)>=1_000_000?'compact':'standard',maximumFractionDigits:Math.abs(v)<1?6:2}).format(v); }
