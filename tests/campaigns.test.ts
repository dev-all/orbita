import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignIndex, homeCampaigns, liveCampaigns } from "../src/lib/campaigns";
test("las campañas respetan su vigencia y mantienen un orden estable", () => {
  const source = homeCampaigns[0];
  assert.equal(liveCampaigns([source], new Date("2026-11-01T02:59:59Z")).length, 0);
  assert.equal(liveCampaigns([source], new Date(source.startsAt!)).length, 1);
  assert.equal(liveCampaigns([source], new Date(source.endsAt!)).length, 0);
  assert.equal(liveCampaigns([{ ...source, enabled: false }], new Date("2026-11-28T12:00:00Z")).length, 0);
  assert.deepEqual(liveCampaigns([...homeCampaigns].reverse(), new Date("2026-11-28T12:00:00Z")).map((campaign) => campaign.id), homeCampaigns.map((campaign) => campaign.id));
});
test("el carrusel recorre ambos extremos y admite cero o una campaña", () => {
  assert.equal(campaignIndex(0, -1, 3), 2);
  assert.equal(campaignIndex(2, 1, 3), 0);
  assert.equal(campaignIndex(0, 1, 1), 0);
  assert.equal(campaignIndex(0, 1, 0), 0);
});
