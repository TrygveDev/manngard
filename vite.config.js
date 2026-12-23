import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
// Each file in public/assets gets a short stamp of its content, so an update never mixes new code with an old sound or texture kept by the browser.
const dir = new URL('./public/assets/', import.meta.url), stamps = () => Object.fromEntries(readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => { const u = (e.parentPath + '/' + e.name).replace(/\\/g, '/'), k = u.slice(u.lastIndexOf('/public/assets/') + 15).replace(/^\/+/, ''); return [k, createHash('sha256').update(readFileSync(u)).digest('hex').slice(0, 8)]; }));
// Relative base so the built folder runs from itch.io, GitHub Pages, Cloudflare Pages, or any subfolder.
export default defineConfig(({ command }) => ({ base: './', define: { __STAMPS: command === 'build' ? stamps() : {} }, build: { target: 'es2022', chunkSizeWarningLimit: 3000, assetsInlineLimit: 0 }, server: { port: 5199 } }));
