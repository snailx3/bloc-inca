# Bloc Inca - Level Generator

Unlimited level generator for **Bloc Inca**, the 3D logic puzzle by Djeco (Sologic range).
The base game only includes 60 challenges: this tool creates new ones on demand, playable with the same 16 wooden blocks.

**Live:** [ledoudi.com/bloc-inca](https://ledoudi.com/bloc-inca/) (FR) · [English version](https://ledoudi.com/bloc-inca/en/)

## Features
- New puzzle at every click, from **Easy** to **Lab** (6 difficulty levels)
- Built-in solver: clues are pruned until each puzzle keeps a single solution
- Uses the real set of 16 blocks, so every level can be built on the table
- 3D preview of the solution and progressive clue types (colours, two-colour, "not", adjacency)
- No install, no account: one static HTML page, FR/EN

## Project structure
| Path | Content |
|---|---|
| `public/bloc-inca/` | Production page (FR) + `en/` |
| `public/bloc-inca-test/` | Staging version, tested before release |
| `generate-en.ps1` | Builds the English page from the French source |
| `wrangler.jsonc` | Hosting: Cloudflare Worker serving `public/` on `ledoudi.com/bloc-inca*` |

## Deployment
Every push to `main` is deployed by Cloudflare Workers Builds. The sitemap and `robots.txt` live in the private repo of the site.

## Disclaimer
Unofficial fan project, not affiliated with or endorsed by Djeco. "Bloc Inca" and "Sologic" belong to their owners.
