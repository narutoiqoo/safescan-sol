import { NextRequest, NextResponse } from 'next/server';
import { buildReport } from '@/lib/analysis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const BASE = 'https://pro-api.coingecko.com/api/v3/onchain';
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

async function cg(path: string, key: string) {
  const response = await fetch(`${BASE}${path}`, {
    headers: { accept: 'application/json', 'x-cg-pro-api-key': key },
    cache: 'no-store', signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    const error = new Error(`CoinGecko returned ${response.status}`) as Error & { status?: number; body?: string };
    error.status = response.status; error.body = body.slice(0, 500); throw error;
  }
  return response.json();
}

export async function POST(req: NextRequest) {
  try {
    const { address } = await req.json();
    if (typeof address !== 'string' || !BASE58.test(address.trim())) {
      return NextResponse.json({ error: 'That address does not look like a valid Solana token address. Check it and try again.' }, { status: 400 });
    }
    const key = process.env.COINGECKO_API_KEY;
    if (!key) return NextResponse.json({ error: 'CoinGecko API key is not configured. Add COINGECKO_API_KEY in Vercel → Project Settings → Environment Variables, then redeploy.' }, { status: 503 });
    const tokenAddress = encodeURIComponent(address.trim());
    const [tokenResult, poolsResult, holdersResult, infoResult] = await Promise.allSettled([
      cg(`/networks/solana/tokens/${tokenAddress}`, key),
      cg(`/networks/solana/tokens/${tokenAddress}/pools?include=base_token,quote_token,dex`, key),
      cg(`/networks/solana/tokens/${tokenAddress}/top_holders?holders=10`, key),
      cg(`/networks/solana/tokens/${tokenAddress}/info`, key)
    ]);
    if (tokenResult.status === 'rejected') {
      const e = tokenResult.reason as Error & {status?:number};
      if (e.status === 404) return NextResponse.json({error:'Token not found on CoinGecko Onchain. Check the address or try again later.'},{status:404});
      if (e.status === 401 || e.status === 403) return NextResponse.json({error:'CoinGecko rejected this API key or your plan does not include this endpoint. Check your API key and subscription.'},{status:502});
      throw e;
    }
    const token = tokenResult.value;
    const pools = poolsResult.status === 'fulfilled' ? poolsResult.value : {data:[]};
    const holders = holdersResult.status === 'fulfilled' ? holdersResult.value : {data:[]};
    const info = infoResult.status === 'fulfilled' ? infoResult.value : {data:null};
    const report = buildReport(address.trim(), token, pools, holders, info);
    if (poolsResult.status === 'rejected') report.flags.push({level:'medium',title:'Pool data could not be loaded',detail:'CoinGecko did not return pool data. Liquidity and pool coverage may be incomplete.'});
    if (holdersResult.status === 'rejected') report.flags.push({level:'medium',title:'Top holder endpoint unavailable',detail:'Your CoinGecko plan may not include top holder data. Holder concentration is not verified.'});
    if (infoResult.status === 'rejected') report.flags.push({level:'low',title:'Token metadata partially unavailable',detail:'Some token metadata could not be retrieved.'});
    if (poolsResult.status === 'rejected' || holdersResult.status === 'rejected') {
      const penalty = (poolsResult.status === 'rejected' ? 10 : 0) + (holdersResult.status === 'rejected' ? 8 : 0);
      report.score = Math.max(0, report.score - penalty);
      report.verdict = report.score >= 75 ? 'Safe' : report.score >= 45 ? 'Caution' : 'Risky';
    }
    return NextResponse.json({ report }, { headers: { 'Cache-Control':'no-store' } });
  } catch (error) {
    console.error('SafeScan analysis error:', error);
    return NextResponse.json({error:'We could not complete this analysis. CoinGecko may be temporarily unavailable or the request timed out. Please try again.'},{status:502});
  }
}
