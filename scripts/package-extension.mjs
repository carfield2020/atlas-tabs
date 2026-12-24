#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const builtClient = path.join(root, "dist", "client");
const extensionDir = path.join(root, "extension");

if (!existsSync(path.join(builtClient, "manifest.json"))) {
  throw new Error("Missing built Chrome extension manifest");
}

rmSync(extensionDir, { recursive: true, force: true });
mkdirSync(extensionDir, { recursive: true });
cpSync(builtClient, extensionDir, { recursive: true });

console.log(`Chrome extension ready: ${extensionDir}`);
