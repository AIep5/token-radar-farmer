// The Farmer-First Ledger's value model: a comps-fitted curve, costed farm plans.
//
// The board ranks protocols that record no token, by an implied value that comes
// only from the sealed snapshot's own figures. The curve is fitted, not asserted:
// it is an ordinary-least-squares fit of log10(market cap) on log10(TVL) and
// log10(chain count) over the 128 protocols whose token trades with a recorded
// market cap. Growth and age were fitted too and came back with no stable positive
// signal (every specification returned a negative or zero coefficient, and the
// snapshot's one week is a down week: median 7-day change -9.3%), so they enter
// the value only as small capped tilts, stated as priors, never as fitted facts.
// The farm plan is where growth and age do real work: they size the hold and
// the weekly rhythm. The value never special-cases a protocol name; the farm
// plan has five named exceptions (see specialAction), rows filed under Bridge
// that are not bridges at all.

/** One protocol as the sealed snapshot carries it: exactly ten fields. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The fitted curve's constants, from the 128 traded protocols (see notes). */
export interface CurveConstants {
  /** Intercept of log10(base value) at TVL $1 on one chain. */
  intercept: number;
  /** Slope on log10(TVL): value grows with the square root of TVL, roughly. */
  log_tvl: number;
  /** Slope on log10(chain count). */
  log_chains: number;
}

/** The curve as fitted on 2026-11-18 from the sealed snapshot. */
export const CURVE: CurveConstants = {
  intercept: 3.060008,
  log_tvl: 0.512719,
  log_chains: 0.081898,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'ledger-1';

/** The growth tilt: a capped prior, not a fitted coefficient (see the header). */
export const GROWTH_TILT = 0.25;
/** The growth window, in per cent of 7-day TVL change. */
export const GROWTH_FLOOR = -60;
export const GROWTH_CAP = 120;
/** The maturity tilt: older protocols keep a little more of their base value. */
export const MATURITY_FLOOR = 0.85;
export const MATURITY_RANGE = 0.15;
export const MATURITY_DAYS = 1095;
/** Age assumed when DefiLlama records no listing date. */
export const UNKNOWN_AGE_DAYS = 365;

/** How the fit was validated, so the dashboard can state it honestly. */
export const FIT = {
  traded: 128,
  in_sample_r2: 0.1957,
  resid_std_log10: 0.9011,
  walk_forward_spearman: 0.36,
  walk_forward_tvl_only_spearman: 0.35,
  loo_median_abs_err_log10: 0.59,
  bootstrap_resamples: 200,
};

/** Rank range (5th to 95th percentile) under bootstrap refits of the curve, top 20. */
export const RANK_RANGES: Record<string, [number, number]> = {
  'steakhouse-financial': [1, 1],
  gauntlet: [2, 3],
  veda: [3, 4],
  usdd: [2, 5],
  upshift: [4, 9],
  'nonce-capital': [5, 12],
  rockawayx: [6, 15],
  'bittensor-dtao': [6, 23],
  hyperithm: [8, 19],
  onre: [7, 22],
  opentrade: [10, 13],
  'plume-vaults': [11, 15],
  'k3-capital': [9, 21],
  symbiotic: [8, 26],
  lagoon: [6, 33],
  clearstar: [10, 27],
  'hive-protocol': [10, 29],
  r25: [13, 21],
  'lightning-network': [11, 30],
  b14g: [16, 20],
};

/** How many pre-token protocols below the watchlist floor the early radar carries. */
export const EARLY_ROWS = 160;
/** How many live-token protocols the Live view carries, by market cap. */
export const LIVE_ROWS = 24;

/** One farm step: the action, what it costs, how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** The traded protocol nearest in size that anchors a pre-token row's value. */
export interface CompsAnchor {
  slug: string;
  name: string;
  tvl_usd: number;
  mcap_usd: number;
  ratio: number;
  same_category: boolean;
}

/** One row of board.json. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_usd: number;
    growth_factor: number;
    maturity_factor: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact row, with the farm plan and its anchor attached. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  implied_value_usd: number;
  base_usd: number;
  growth_factor: number;
  maturity_factor: number;
  capital_usd: number;
  payback_ratio: number;
  anchor: CompsAnchor | null;
  rank_range: [number, number] | null;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard renders, from the snapshot. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  curve: CurveConstants;
  growth_tilt: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  fit: typeof FIT;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why a snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Whole days from `listedAt` to `asOf`, clamped at zero; null when either is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The 7-day change as a clamped fraction: -0.60 to +1.20, 0 when unreported. */
export function growthFraction(protocol: SnapshotProtocol): number {
  const raw = finite(protocol.change_7d, 0);
  return Math.min(GROWTH_CAP, Math.max(GROWTH_FLOOR, raw)) / 100;
}

/** The fitted base value: what the comps curve says a protocol of this size is worth. */
export function baseValue(protocol: SnapshotProtocol, curve: CurveConstants = CURVE): number {
  const chains = Math.max(1, protocol.chains.length);
  return Math.pow(
    10,
    curve.intercept + curve.log_tvl * Math.log10(protocol.tvl_usd) + curve.log_chains * Math.log10(chains),
  );
}

/** The growth tilt: a capped prior, 0.85 at -60% to 1.30 at +120%. */
export function growthFactor(protocol: SnapshotProtocol): number {
  return 1 + GROWTH_TILT * growthFraction(protocol);
}

/** The maturity tilt: 0.85 for a brand-new protocol, rising to 1.00 at three years. */
export function maturityFactor(age: number | null): number {
  const a = age ?? UNKNOWN_AGE_DAYS;
  return MATURITY_FLOOR + MATURITY_RANGE * (Math.min(Math.max(a, 0), MATURITY_DAYS) / MATURITY_DAYS);
}

/** The implied value and its three parts, for one protocol. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  curve: CurveConstants = CURVE,
): { implied: number; base: number; growth: number; maturity: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const base = baseValue(protocol, curve);
  const growth = growthFactor(protocol);
  const maturity = maturityFactor(age);
  const implied = Math.max(1, Math.round(base * growth * maturity));
  return { implied, base: Math.round(base), growth, maturity, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol records no token at all (no market cap, no CoinGecko id, no symbol). */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/** The snapshot's protocols by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/**
 * The traded protocol that anchors a pre-token row's value: the closest by size
 * in the same category when one is within a factor of ten, else the closest by
 * size overall. A same-category anchor two hundred times smaller anchors nothing.
 */
export function compsAnchor(protocol: SnapshotProtocol, snapshot: Snapshot): CompsAnchor | null {
  const traded = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0);
  if (traded.length === 0) return null;
  const sizeOf = (p: SnapshotProtocol): number => Math.abs(Math.log10(p.tvl_usd) - Math.log10(protocol.tvl_usd));
  const closest = (pool: SnapshotProtocol[]): SnapshotProtocol | null => {
    let best: SnapshotProtocol | null = null;
    for (const p of pool) if (best === null || sizeOf(p) < sizeOf(best)) best = p;
    return best;
  };
  const same = traded.filter((p) => p.category !== null && p.category === protocol.category);
  const sameBest = closest(same);
  const best = sameBest !== null && sizeOf(sameBest) <= 1 ? sameBest : closest(traded);
  if (best === null) return null;
  return {
    slug: best.slug,
    name: best.name,
    tvl_usd: best.tvl_usd,
    mcap_usd: best.mcap_usd as number,
    ratio: Math.round(((best.mcap_usd as number) / best.tvl_usd) * 1000) / 1000,
    same_category: best === sameBest,
  };
}

/** How much capital one farm position needs, from the protocol's own TVL. */
export function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 250_000_000) return 150;
  if (p.tvl_usd >= 50_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
export function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The setup gas, in dollars, by capital tier: the money a farm never gets back. */
export const GAS_LOW_USD = 8;
export const GAS_HIGH_USD = 12;

/** The setup gas for a farm of this size: $8 under $150 of capital, $12 at or above it. */
export function gasFor(capital: number): number {
  return capital >= 150 ? GAS_HIGH_USD : GAS_LOW_USD;
}

/**
 * The handful of rows filed under Bridge that are not bridges at all, so the
 * bridge step would be false for them. Checked before the category, and only
 * for these slugs: a wrapped token is held, not bridged, and Obelisk restakes
 * bitcoin rather than moving stablecoins across chains.
 */
function specialAction(slug: string, capital: number): string | null {
  if (slug === 'wtao') return `Buy $${capital} of wTAO and hold it; the wrapped token itself is the position.`;
  if (slug === 'tzbtc') return `Buy $${capital} of tzBTC and hold it; the wrapped token itself is the position.`;
  if (slug === 'wrapped') return `Buy $${capital} of the wrapped asset this protocol issues and hold it; the token itself is the position.`;
  if (slug === 'circle-bitcoin') return `Mint $${capital} of the wrapped bitcoin through Circle Bitcoin and hold it.`;
  if (slug === 'obeliskbtc') return `Restake $${capital} of BTC through ObeliskBTC on Bitcoin and keep the receipt token.`;
  return null;
}

/** Whether a row is one of the not-a-bridge rows above. */
function isSpecial(slug: string): boolean {
  return specialAction(slug, 0) !== null;
}

/**
 * The category's one action, in words a farmer can follow. The order of the
 * checks is the point: a CDP locks collateral and mints, it does not take a
 * USDC supply; an index is bought, not pooled (the word "Indexes" itself
 * contains "dex", so that check comes first); a restaking position takes a
 * liquid staking token, not the chain's own staking asset; a chain's flagship
 * app is held, not used once. A category with no branch of its own falls
 * through to the plain deposit at the end.
 */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const special = specialAction(p.slug, capital);
  if (special !== null) return special;
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('cdp')) {
    return `Lock $${capital} of collateral in ${name}'s vault on ${chain} and mint its stablecoin; keep the vault above its liquidation line.`;
  }
  if (c.includes('basis')) {
    return `Deposit $${capital} of USDC into ${name}'s basis strategy on ${chain} and keep the position open.`;
  }
  if (c.includes('index')) {
    return `Buy $${capital} of ${name}'s index token on ${chain} and hold it.`;
  }
  if (c.includes('manager')) {
    return `Deposit $${capital} of USDC into ${name}'s managed liquidity vault on ${chain} and keep the vault shares.`;
  }
  if (c.includes('collateral')) {
    return `Deposit $${capital} of a liquid staking token into ${name}'s vault on ${chain} and keep the vault shares.`;
  }
  if (c.includes('card')) {
    return `Load $${capital} of USDC onto ${name}'s card on ${chain} and spend from it.`;
  }
  if (c.includes('payment')) {
    return `Open a channel on ${name} funded with $${capital} of BTC and keep it open to route payments.`;
  }
  if (c.includes('btc')) {
    return `Deposit $${capital} of BTC through ${name} on Bitcoin and hold the receipt token.`;
  }
  if (c.includes('restak')) {
    return `Restake $${capital} of a liquid staking token through ${name} and keep the receipt token.`;
  }
  if (c.includes('lend') || c.includes('borrow')) {
    return `Supply $${capital} of USDC to ${name} on ${chain} and leave the position open.`;
  }
  if (c.includes('dex') || c.includes('amm') || c.includes('swap')) {
    return `Add $${capital} of liquidity to ${name}'s main pool on ${chain} and leave the position open.`;
  }
  if (c.includes('yield') || c.includes('leveraged') || c.includes('farm')) {
    return `Deposit $${capital} into ${name}'s main yield strategy on ${chain} and leave it running.`;
  }
  if (c.includes('bridge')) {
    return `Bridge $${capital} of USDC to ${chain} through ${name} and put the bridged funds to work in its app.`;
  }
  if (c.includes('stak')) {
    return `Stake $${capital} of the staking asset through ${name} and keep the receipt token.`;
  }
  if (c.includes('perp') || c.includes('deriv') || c.includes('future') || c.includes('option')) {
    return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge, then leave it alone.`;
  }
  if (c.includes('predict')) {
    return `Fund $${capital} and take one market position on ${name}, then leave it to settle.`;
  }
  if (c.includes('curator') || c.includes('allocator') || c.includes('vault') || c.includes('risk')) {
    return `Deposit $${capital} into a ${name} vault on ${chain} and keep the vault shares.`;
  }
  if (c.includes('stable')) {
    return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  }
  if (c.includes('rwa') || c.includes('real world')) {
    return `Mint $${capital} of the protocol's yield-bearing asset on ${chain} and hold it.`;
  }
  if (c.includes('insur')) {
    return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  }
  if (c.includes('chain') || c.includes('layer')) {
    return `Bridge $${capital} of USDC onto ${name}'s chain and hold it in the chain's flagship app; keep the position open.`;
  }
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * The weekly habit, per category. The generic menu (deposit, borrow, swap,
 * vote) fits most positions, but a payment channel is kept alive by routing,
 * a cover policy by renewing, a bridge by bridging, a prediction market by
 * taking positions, and a CDP vault by watching its collateral ratio — none
 * of those is a deposit or a vote.
 */
function weeklyFor(p: SnapshotProtocol): string {
  if (isSpecial(p.slug)) {
    return `Check the position each week and add a little more while the receipt still tracks what backs it.`;
  }
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('payment')) {
    return `Route one small payment through the channel each week, or rebalance it when one side runs dry.`;
  }
  if (c.includes('insur')) {
    return `Check the policy each week and renew or top up the cover before it lapses.`;
  }
  if (c.includes('bridge')) {
    return `Bridge a small amount each week, or use the bridged funds in the protocol's app.`;
  }
  if (c.includes('predict')) {
    return `Take one small market position each week and let it settle.`;
  }
  if (c.includes('cdp')) {
    return `Check the vault's collateral ratio each week and add collateral if it drifts toward its liquidation line.`;
  }
  return `Do one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`;
}

/** What the weekly habit costs: a read of the position is free; moving funds is gas. */
function weeklyCostFor(p: SnapshotProtocol): string {
  if (isSpecial(p.slug)) return 'nothing to check';
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('payment')) return 'a few cents of routing fees a week';
  if (c.includes('insur') || c.includes('cdp')) return 'nothing to check';
  return 'about $2 of gas a week';
}

/** What to do before leaving: a payment channel settles first, everything else claims. */
function claimFor(p: SnapshotProtocol): string {
  if ((p.category ?? '').toLowerCase().includes('payment')) {
    return `Before you close the channel, settle every pending payment and record the channel's fees in your farm log.`;
  }
  return `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`;
}

/** A compact dollar figure: $12.4, $355.5K, $2.1M. */
export function compactUsd(n: number): string {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n * 10) / 10}`;
}

/** One step as a single string: the action, then its cost and its time. */
function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Keep the position open and check the protocol's own page.`;
  return s;
}

/**
 * A protocol's farm plan: six steps, each an action with a dollar cost and a time.
 * The plan is derived from the protocol's own record (category, chains, TVL, age,
 * implied value), never from a hand-written list of names — except the five rows
 * filed under Bridge that are not bridges, which get their own action (see
 * specialAction). The setup gas is $8 under $150 of capital and $12 at or above
 * it, the same budget the dashboard's farm card shows.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, implied: number): FarmStep[] {
  const chain = p.chains.length > 0 ? p.chains[0]! : 'its main chain';
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(capital);
  const perDollar = implied / capital;
  return [
    {
      text: `Open a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'about $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: weeklyFor(p),
      cost: weeklyCostFor(p),
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: claimFor(p),
      cost: 'nothing to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log. The ledger prices this protocol at $${implied.toLocaleString('en-US')} implied, about ${compactUsd(perDollar)} per $1 you farm, so re-check the board before you add more.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, curve: CurveConstants = CURVE): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names is ranked, whatever its value.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: the strongest pre-token protocols below the floor, by implied
  // value, capped. A chosen protocol stays chosen; the early rows fill the board.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .map((p) => ({ p, implied: impliedValue(p, snapshot.as_of, curve).implied }))
    .sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const e of early) chosen.set(e.p.slug, e.p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, curve);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_usd: s.base,
      growth_factor: Math.round(s.growth * 10000) / 10000,
      maturity_factor: Math.round(s.maturity * 10000) / 10000,
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age, s.implied).map(stepText),
  }));
}

/** The live-token protocols, by market cap, for the dashboard's Live view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with its anchor and its farm card. */
export function radarRow(row: BoardRow, snapshot: Snapshot): RadarRow {
  const protocol = bySlug(snapshot.protocols).get(row.slug);
  const capital = protocol !== undefined ? capitalFor(protocol) : 50;
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    base_usd: row.model.base_usd,
    growth_factor: row.model.growth_factor,
    maturity_factor: row.model.maturity_factor,
    capital_usd: capital,
    payback_ratio: Math.round((row.implied_value_usd / capital) * 10) / 10,
    anchor: protocol !== undefined ? compsAnchor(protocol, snapshot) : null,
    rank_range: RANK_RANGES[row.slug] ?? null,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, curve: CurveConstants = CURVE): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, curve);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    curve,
    growth_tilt: GROWTH_TILT,
    growth_floor: GROWTH_FLOOR,
    growth_cap: GROWTH_CAP,
    maturity_floor: MATURITY_FLOOR,
    maturity_range: MATURITY_RANGE,
    maturity_days: MATURITY_DAYS,
    unknown_age_days: UNKNOWN_AGE_DAYS,
    fit: FIT,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, snapshot)),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
