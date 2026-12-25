import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { fearGreedBand, formatMoney, formatPercent } from "../widgets/format";
import { getHalvingData, halvingFromHeight } from "../widgets/halving";
import { chunk } from "../widgets/heatmap";

afterEach(() => mock.restoreAll());

test("the halving countdown matches known blocks", () => {
  const start = halvingFromHeight(840000, false);
  assert.equal(start.nextHeight, 1050000);
  assert.equal(start.currentSubsidy, 3.125);
  assert.equal(start.nextSubsidy, 1.5625);
  assert.equal(start.progress, 0);

  const last = halvingFromHeight(1049999, false);
  assert.equal(last.blocksRemaining, 1);
  assert.equal(last.days, 0);
});

test("without a connection the block height is an estimate and says so", async () => {
  mock.method(globalThis, "fetch", async () => {
    throw new Error("offline");
  });
  assert.equal((await getHalvingData()).estimated, true);
  mock.restoreAll();
  mock.method(globalThis, "fetch", async () => new Response("900000\n"));
  const live = await getHalvingData();
  assert.equal(live.estimated, false);
  assert.equal(live.height, 900000);
});

test("money and percent are easy to read", () => {
  assert.equal(formatMoney(1234567.891), "$1,234,567.89");
  assert.equal(formatMoney(-1500), "-$1,500.00");
  assert.equal(formatPercent(2.5), "+2.50%");
  assert.equal(formatPercent(0), "0.00%");
});

test("fear and greed uses the same bands as the website", () => {
  const labels = [0, 20, 21, 40, 60, 80, 81, 100].map((v) => fearGreedBand(v).label);
  assert.deepEqual(labels, [
    "Extreme Fear", "Extreme Fear", "Fear", "Fear",
    "Neutral", "Greed", "Extreme Greed", "Extreme Greed",
  ]);
});

test("the heatmap fills its rows in order", () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});
