import assert from "node:assert/strict";
import test from "node:test";
import { isOpinionHeadline } from "../lib/news-tone";

test("görüş ve tahmin başlığı elenir", () => {
  for (const headline of [
    "Prediction: Sandisk Stock Will Skyrocket in 2027 After This Incredible News From Micron Technology",
    "Rocket Lab Can Now Take On Starlink, Here's How I'm Playing It",
    "What Is Coca-Cola (KO) Planning With Its New Exclusive Sprite Launch?",
    "2 Best AI Stocks to Buy Now",
    "Micron: Upgrading To Buy After Earnings",
    "Nvidia Is a Strong Buy Right Now",
    "Why Sandisk Stock Is a Screaming Buy",
    "Why I Sold All of Nvidia",
    "Coca-Cola (KO) Stock May Trade Near Fair Value After Nordic Bottling Shift",
  ]) assert.equal(isOpinionHeadline(headline), true, headline);
});

test("olay haberi kalır", () => {
  for (const headline of [
    "Rocket Lab wins $805 million Space Development Agency contract",
    "Micron forecasts second-quarter revenue above estimates",
    "Pfizer drug meets goal in Phase I trial",
    "Medtronic pump subject to Class I recall",
    "Coca-Cola names Henrique Braun chief executive",
    "Nvidia to acquire Groq assets in $20 billion deal",
  ]) assert.equal(isOpinionHeadline(headline), false, headline);
});
