'use client';
import { useRef, useState } from 'react';
import { AlertTriangle, ArrowDownToLine, ArrowUpRight, CheckCircle2, CircleHelp, ExternalLink, LoaderCircle, Search, ShieldCheck, ShieldAlert, Wallet, X } from 'lucide-react';
import { toPng } from 'html-to-image';
import type { TokenReport } from '@/lib/analysis';
import { formatUsd } from '@/lib/analysis';

const short = (s:string) => `${s.slice(0,6)}...${s.slice(-6)}`;
const fmt = (v:number|null) => v === null ? 'Unavailable' : formatUsd(v);
const pct = (v:number|null) => v === null ? 'Unavailable' : `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
const TokenLogo = ({src,symbol,className=''}:{src?:string|null;symbol:string;className?:string}) => <div className={`token-logo ${className}`}><span>{symbol.slice(0,1).toUpperCase() || '?'}</span>{src && <img src={src} alt={`${symbol} token logo`} onError={e=>{e.currentTarget.style.display='none';}} />}</div>;

export default function SafeScan() {
  const [address,setAddress] = useState('');
  const [report,setReport] = useState<TokenReport|null>(null);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  async function analyze(e?:React.FormEvent) {
    e?.preventDefault(); setError(''); setReport(null);
    const value = address.trim();
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) { setError('Enter a valid Solana token address (32–44 Base58 characters).'); return; }
    setLoading(true);
    try {
      const res = await fetch('/api/analyze',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({address:value})});
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed. Please try again.');
      setReport(data.report);
      setTimeout(()=>document.getElementById('report')?.scrollIntoView({behavior:'smooth',block:'start'}),100);
    } catch(err) { setError(err instanceof Error ? err.message : 'Something went wrong.'); }
    finally { setLoading(false); }
  }
  async function downloadCard() {
    if (!reportRef.current) return;
    try { const dataUrl = await toPng(reportRef.current,{cacheBust:true,pixelRatio:2,backgroundColor:'#eef3ed'}); const a=document.createElement('a'); a.download=`safescan-${report?.symbol.toLowerCase() ?? 'token'}-report.png`; a.href=dataUrl; a.click(); }
    catch { setError('Could not create the report image. Please try again.'); }
  }
  const color = report?.verdict === 'Safe' ? 'green' : report?.verdict === 'Risky' ? 'red' : 'yellow';
  const scoreStyle = report ? {background:`conic-gradient(var(--${color}) ${report.score*3.6}deg, #dce5dd 0deg)`} : undefined;

  return <main className="shell">
    <header className="topbar"><a className="brand" href="/" aria-label="SafeScan SOL home"><img src="/logo.png" alt="SafeScan SOL logo"/><span>SafeScan <b>SOL</b></span></a><div className="top-meta"><span className="live-dot"/> SOLANA TOKEN SAFETY <span className="top-divider"/> READ ONLY</div></header>
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow">ONCHAIN RISK INTELLIGENCE</div><h1>Look closer.<br/><em>Trade wiser.</em></h1><p className="lead">A clearer view of Solana token risk. Review holder concentration, liquidity and market activity before making your own decision.</p>
        <form className="search-panel" onSubmit={analyze}><label htmlFor="token-address">SOLANA TOKEN ADDRESS</label><div className="search-row"><Search size={19}/><input id="token-address" value={address} onChange={e=>setAddress(e.target.value)} placeholder="Paste token contract address" autoComplete="off" spellCheck={false}/>{address && <button className="clear" type="button" aria-label="Clear address" onClick={()=>{setAddress('');setError('');}}><X size={16}/></button>}<button className="analyze" type="submit" disabled={loading}>{loading?<><LoaderCircle className="spin" size={17}/> Checking</>:<>Analyze token <ArrowUpRight size={17}/></>}</button></div>{error && <div className="error-msg"><AlertTriangle size={15}/>{error}</div>}<div className="search-note"><ShieldCheck size={14}/> No wallet connection <span>·</span> No signing <span>·</span> Read-only analysis</div></form>
      </div>
      <div className="hero-art"><div className="art-glow"/><div className="art-top"><span>SAFESCAN / 001</span><span>ONCHAIN VIEW</span></div><div className="hero-logo">{report?.image ? <TokenLogo src={report.image} symbol={report.symbol} className="hero-token-logo"/> : <div className="hero-token-placeholder"><span>◎</span><small>TOKEN LOGO</small></div>}</div><div className="art-bottom"><div><small>BUILT FOR SOLANA</small><strong>Know the signals.</strong></div><div className="orbit-mark">S<span>.</span></div></div></div>
    </section>

    {report && <section id="report" className="report-section"><div className="report-toolbar"><div><div className="eyebrow">TOKEN ANALYSIS REPORT</div><h2>Your safety snapshot</h2></div><button className="download-btn" onClick={downloadCard}><ArrowDownToLine size={16}/> Download report</button></div>
      <div className="report-capture" ref={reportRef}>
        <div className="token-heading"><div className="token-ident"><TokenLogo src={report.image} symbol={report.symbol} className="token-icon"/><div><h3>{report.name} <span>({report.symbol})</span></h3><a href={`https://solscan.io/token/${report.address}`} target="_blank" rel="noreferrer">{short(report.address)} <ExternalLink size={12}/></a></div></div><span className="report-tag">SOLANA · COINGECKO DATA</span></div>
        <div className="score-panel"><div className="score-ring" style={scoreStyle}><div className="score-inner"><strong>{report.score}</strong><span>OUT OF 100</span></div></div><div className="score-copy"><span className={`verdict ${color}`}>{report.verdict==='Safe'?<CheckCircle2 size={17}/>:<ShieldAlert size={17}/>} {report.verdict}</span><h3>{report.verdict==='Safe'?'Fewer major risk signals detected':report.verdict==='Risky'?'Several significant risk signals detected':'Some risk signals need attention'}</h3><p>This score is an automated indicator based on available CoinGecko onchain data, not a guarantee or investment recommendation.</p></div></div>
        <div className="metric-grid"><Metric label="PRICE" value={fmt(report.price)}/><Metric label="24H CHANGE" value={pct(report.priceChange24h)} tone={report.priceChange24h===null?'':report.priceChange24h>=0?'positive':'negative'}/><Metric label="MARKET CAP" value={fmt(report.marketCap)}/><Metric label="24H VOLUME" value={fmt(report.volume24h)}/><Metric label="LIQUIDITY" value={fmt(report.liquidity)}/><Metric label="EARLIEST POOL AGE" value={report.ageDays===null?'Unavailable':report.ageDays<1?`${Math.round(report.ageDays*24)} hours`:`${report.ageDays.toFixed(1)} days`}/><Metric label="HOLDERS" value={report.holdersCount===null?'Unavailable':report.holdersCount.toLocaleString()}/><Metric label="POOLS RETURNED" value={String(report.poolsCount)}/></div>
        <div className="report-columns"><div className="data-panel"><div className="panel-heading"><div><span className="eyebrow">OWNERSHIP</span><h3>Top 10 holders</h3></div><span className="mini-chip">{report.top10Share===null?'N/A':`${report.top10Share.toFixed(1)}% combined`}</span></div>{report.topHolders.length?report.topHolders.map((h,i)=><div className="holder-row" key={`${h.address}-${i}`}><span className="holder-index">{String(i+1).padStart(2,'0')}</span><div className="holder-main"><div className="holder-address">{short(h.address)}</div><div className="holder-bar"><i style={{width:`${Math.min(100,h.percentage)}%`}}/></div></div><b>{h.percentage.toFixed(2)}%</b></div>):<div className="empty-state"><CircleHelp size={18}/> Holder data unavailable for this token or API plan.</div>}</div>
          <div className="data-panel"><div className="panel-heading"><div><span className="eyebrow">LIQUIDITY CHECK</span><h3>Pool health</h3></div><span className="mini-chip">{report.poolsCount} pools</span></div><div className="liquidity-row"><span>Reported liquidity</span><b>{fmt(report.liquidity)}</b></div><div className="liquidity-row"><span>Liquidity lock status</span><b className="unverified">Unverified</b></div><p className="lock-note">CoinGecko pool data alone cannot confirm whether liquidity is locked or removable. Verify lock contracts independently.</p><div className="liquidity-row"><span>Earliest known pool age</span><b>{report.ageDays===null?'Unavailable':`${report.ageDays.toFixed(1)} days`}</b></div></div></div>
        <div className="flags-panel"><div className="panel-heading"><div><span className="eyebrow">AUTOMATED REVIEW</span><h3>Risk signals</h3></div><span className="mini-chip">{report.flags.length} findings</span></div><div className="flag-list">{report.flags.map((f,i)=><div className="flag-item" key={i}><span className={`flag-icon ${f.level}`}>{f.level==='high'?<AlertTriangle size={15}/>:f.level==='medium'?<AlertTriangle size={15}/>:<CircleHelp size={15}/>}</span><div><b>{f.title}</b><p>{f.detail}</p></div><span className={`flag-level ${f.level}`}>{f.level}</span></div>)}</div></div>
        <div className="capture-footer"><span>SAFESCAN SOL · AUTOMATED ONCHAIN REVIEW</span><span>Data by CoinGecko API · Not financial advice</span></div>
      </div><p className="disclaimer">Analysis is limited to data returned by CoinGecko. Holder data may require an eligible API plan. Liquidity lock status, authority risks, malicious code and wash trading cannot be conclusively established by this report.</p>
    </section>}

    <section className="how"><div><div className="eyebrow">A CLEARER CHECK</div><h2>Understand the risks<br/>before the trade.</h2></div><div className="how-grid"><div><span>01</span><b>Paste an address</b><p>Enter any Solana token mint address. No wallet required.</p></div><div><span>02</span><b>Review onchain data</b><p>See market activity, pools and holder distribution.</p></div><div><span>03</span><b>Make your own call</b><p>Use risk signals as a starting point for deeper research.</p></div></div></section>
    <footer><div className="footer-left"><a className="brand footer-brand" href="/"><img src="/logo.png" alt=""/><span>SafeScan <b>SOL</b></span></a><p>Data by CoinGecko API. Not financial advice. Always do your own research.</p></div><a className="official-x" href="https://x.com/IParvel56536" target="_blank" rel="noreferrer"><svg className="x-brand-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-7.4L5.5 22H2.3l7.3-8.4L2 2h6.5l4.4 6.8L18.9 2Zm-1.1 18h1.7L7.4 3.9H5.6L17.8 20Z"/></svg><span>Official X</span><ExternalLink size={11}/></a></footer>
  </main>;
}
function Metric({label,value,tone=''}:{label:string,value:string,tone?:string}) { return <div className="metric"><span>{label}</span><b className={tone}>{value}</b></div>; }
