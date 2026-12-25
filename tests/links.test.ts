import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveNotificationTarget } from "../utils/notificationLink";
import { handleNativeNavigation } from "../utils/webViewBridge";

const site = "https://www.thecrypto.wiki";

test("a notification opens the matching tab inside the app", () => {
  assert.deepEqual(resolveNotificationTarget({ type: "og", url: `${site}/crypto-ogs/hal` }), {
    pathname: "/(tabs)/ogs",
    targetTab: "ogs",
    url: `${site}/crypto-ogs/hal?isApp=true`,
  });
  assert.equal(
    resolveNotificationTarget({ type: "unknown", url: `${site}/exchanges/kraken` })?.targetTab,
    "exchanges",
  );
});

test("a notification can never open someone else's site", () => {
  for (const url of [
    "https://example.com/posts/bitcoin",
    "https://www.thecrypto.wiki.example.com/posts/bitcoin",
    "https://www.thecrypto.wiki@example.com/posts/bitcoin",
    "http://www.thecrypto.wiki/posts/bitcoin",
    "javascript:alert(1)",
  ]) {
    assert.equal(resolveNotificationTarget({ type: "post", url }), null, url);
  }
  for (const payload of [null, "text", {}, { type: "post" }]) {
    assert.equal(resolveNotificationTarget(payload), null);
  }
});

test("the website can only open the portfolio screen", () => {
  const opened: string[] = [];
  const router = { push: (path: string) => void opened.push(path) };
  assert.equal(handleNativeNavigation({ type: "NAVIGATE", path: "/portfolio" }, router), true);
  assert.equal(handleNativeNavigation({ type: "NAVIGATE", path: "/other" }, router), false);
  assert.equal(handleNativeNavigation({}, router), false);
  assert.deepEqual(opened, ["/portfolio"]);
});
