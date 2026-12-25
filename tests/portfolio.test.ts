import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { saved } from "./setup";
import { PortfolioAPI } from "../utils/portfolioAPI";
import { PortfolioHistory } from "../utils/portfolioHistory";
import {
  computeAllocations,
  computeBestWorstPerformers,
  diversificationNote,
} from "../utils/portfolioInsights";
import { PortfolioStorage, type PortfolioAsset } from "../utils/portfolioStorage";

const asset = (symbol: string, amount: number, bought: number, now: number): PortfolioAsset => ({
  id: symbol,
  symbol,
  name: symbol,
  amount,
  purchasePrice: bought,
  currentPrice: now,
  lastUpdated: 0,
  dateAdded: "2026-01-01",
});

beforeEach(() => {
  saved.clear();
  PortfolioAPI.clearCache();
});
afterEach(() => mock.restoreAll());

test("the total adds up value, cost and profit", async () => {
  const summary = await PortfolioStorage.calculateSummary([
    asset("BTC", 0.5, 40000, 60000),
    asset("ETH", 10, 3000, 2000),
  ]);
  assert.equal(summary.totalValue, 50000);
  assert.equal(summary.totalInvested, 50000);
  assert.equal(summary.totalProfitLoss, 0);
  assert.equal(summary.totalProfitLossPercent, 0);
});

test("coins received for free do not divide by zero", async () => {
  const summary = await PortfolioStorage.calculateSummary([asset("AIR", 100, 0, 2)]);
  assert.equal(summary.totalProfitLoss, 200);
  assert.equal(summary.totalProfitLossPercent, 0);
  assert.deepEqual(computeBestWorstPerformers([asset("AIR", 100, 0, 2)]), {
    best: null,
    worst: null,
  });
});

test("a missing price keeps the last known one", async () => {
  await PortfolioStorage.saveAsset(asset("BTC", 1, 40000, 60000));
  await PortfolioStorage.saveAsset(asset("ETH", 1, 3000, 2000));
  await PortfolioStorage.updateAssetPrices(new Map([["BTC", 65000]]));
  const prices = (await PortfolioStorage.getAllAssets()).map((a) => a.currentPrice);
  assert.deepEqual(prices, [65000, 2000]);
});

test("shares add up to 100% and the largest comes first", () => {
  const shares = computeAllocations([asset("ETH", 1, 1, 1000), asset("BTC", 1, 1, 3000)]);
  assert.deepEqual(shares.map((s) => [s.symbol, s.percent]), [["BTC", 75], ["ETH", 25]]);
  assert.match(diversificationNote(shares)!, /BTC makes up 75%.*highly concentrated/);
  assert.equal(diversificationNote(shares.slice(0, 1)), null);
  assert.deepEqual(computeAllocations([]), []);
});

test("best and worst go by percent, not by size", () => {
  const { best, worst } = computeBestWorstPerformers([
    asset("BTC", 10, 100, 110),
    asset("TINY", 0.01, 1, 3),
    asset("ETH", 10, 100, 50),
  ]);
  assert.equal(best!.symbol, "TINY");
  assert.equal(worst!.symbol, "ETH");
});

test("quick refreshes replace the last chart point instead of adding one", async () => {
  const minute = 60_000;
  await PortfolioHistory.record(100, 0);
  await PortfolioHistory.record(110, 10 * minute);
  await PortfolioHistory.record(120, 60 * minute);
  const points = await PortfolioHistory.record(999, 30 * minute);
  assert.deepEqual(points, [
    { t: 10 * minute, v: 110 },
    { t: 60 * minute, v: 120 },
  ]);
});

test("one unknown coin does not block the other prices", async () => {
  mock.method(globalThis, "fetch", async (input: unknown) => {
    const url = decodeURIComponent(String(input));
    if (url.includes("symbols=")) return new Response("", { status: 400 });
    if (url.endsWith("symbol=BTCUSDT")) return Response.json({ symbol: "BTCUSDT", price: "65000.5" });
    return new Response("", { status: 400 });
  });
  const prices = await PortfolioAPI.getMultiplePrices(["btc", "NOPE", "BTC"]);
  assert.deepEqual([...prices], [["BTC", 65000.5]]);
});

test("prices are cached for a few minutes", async () => {
  const call = mock.method(globalThis, "fetch", async () =>
    Response.json([{ symbol: "BTCUSDT", price: "1" }]),
  );
  await PortfolioAPI.getMultiplePrices(["BTC"]);
  await PortfolioAPI.getMultiplePrices(["BTC"]);
  assert.equal(call.mock.callCount(), 1);
});
