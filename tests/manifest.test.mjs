import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("manifest grants live-tab capabilities without bookmark access", async () => {
  const manifest = JSON.parse(await readFile(new URL("../public/manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.permissions.includes("tabs"));
  assert.ok(manifest.permissions.includes("tabGroups"));
  assert.ok(manifest.permissions.includes("sidePanel"));
  assert.equal(manifest.permissions.includes("bookmarks"), false);
  assert.equal(manifest.side_panel.default_path, "index.html");
});
