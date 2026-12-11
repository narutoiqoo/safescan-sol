# SafeScan SOL

A read-only Solana token safety dashboard built with Next.js. Live analysis is served by a server-side API route that calls CoinGecko's Onchain API. There is no demo mode and no sample report data.

## Requirements
- Node.js 20.9 or newer
- A CoinGecko API key with access to the Onchain DEX endpoints used by this app. The top-holder endpoint is listed by CoinGecko for Analyst plan and above.

## Local setup
1. Install dependencies: `npm install`
2. Create `.env.local` in the project root (never commit it):

   ```env
   COINGECKO_API_KEY=your_api_key_here
   ```

3. Start the development server: `npm run dev`
4. Open http://localhost:3000

## Production build

```bash
npm run build
npm start
```

## Deploy to Vercel
1. Create a GitHub account/repository and upload the contents of this folder.
2. In Vercel, choose **Add New → Project**, import the repository, and keep the detected Next.js settings.
3. Before deploying, open **Environment Variables** and add:
   - Name: `COINGECKO_API_KEY`
   - Value: your CoinGecko API key
   - Environments: Production, Preview, Development (as needed)
4. Deploy. When changing the key later, save it and redeploy.

## Data and limitations
- Network slug is `solana`.
- The app requests token data, token pools, top holders (10), and token metadata. Age is estimated from token metadata or the earliest pool creation timestamp returned from CoinGecko Onchain endpoints.
- Top-holder data is an Analyst-plan-and-above endpoint according to CoinGecko; lower plans may not return it. If unavailable, the report explicitly marks holder data as unavailable and adds a risk signal.
- CoinGecko pool data does not prove that LP tokens are locked or burned. SafeScan always labels lock status **Unverified** rather than claiming a lock.
- The score is a transparent heuristic based on returned data, not an audit, guarantee, or investment recommendation.
- Volume/liquidity anomalies are only review signals, not proof of wash trading or fake volume.
- No wallet connection, signing, transaction submission, or private key handling is implemented.

## Official account
https://x.com/IParvel56536
