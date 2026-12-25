# Blunderwood

**Every chess game you lost is a puzzle.** Give your chess.com name. Blunderwood finds the move that lost each game, shows
the habit behind your losses, and makes puzzles from your own positions.

It runs in your browser. No account, no password, no server.

<a href="https://www.producthunt.com/products/blunderwood?embed=true&amp;utm_source=badge-featured&amp;utm_medium=badge&amp;utm_campaign=badge-blunderwood"><img alt="Find Blunderwood on Product Hunt" width="250" height="54" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1382538&amp;theme=light"></a>

![Blunderwood's front page: a chessboard made of blocks, with the losing move marked](docs/images/front.jpg)

## What it does

- **Reviews your losses.** Reads your last 1 to 50 lost games from chess.com and has Stockfish check every move.
- **Shows your habits.** Which mistakes decide your games, in which part of the game, and whether you were rushing.
- **Makes puzzles.** First from moves you missed, then new ones grown from your games. The ones you miss come back later.
- **Reviews any single game.** Paste a PGN from any site.
- **Has a coach, if you want one.** A model on your own computer, through [Ollama](https://ollama.com), explains each mistake.

![A report: the habit to work on first, with an example on the board](docs/images/report.jpg)

*The report in the picture is made from three famous games of the 1850s.*

## Run it

You need [Node.js](https://nodejs.org) 22.18 or newer and [pnpm](https://pnpm.io/installation).

```bash
git clone https://github.com/Aravindakrishnan/Blunderwood.git blunderwood
cd blunderwood
pnpm install
pnpm dev
```

Open <http://localhost:2180>. That's all: there are no keys, no database and no settings to fill in.

### Turn on the coach (optional)

1. Install [Ollama](https://ollama.com/download) and open it.
2. Get a model: `ollama pull qwen3.5:4b`
3. Open the app again. The coach finds the model by itself.

On a public website the visitor also has to allow that site in Ollama. The app shows how, under "How to set it up".

## How it works

| Step | Where | Code |
|---|---|---|
| Get your lost games | chess.com's public data, asked by your browser | `src/lib/chess/chesscom.ts` |
| Find the mistakes | Stockfish 19 lite, in Web Workers | `src/lib/chess/engine.ts`, `review.ts` |
| Name the habits | Plain code, from the engine's lines | `src/lib/chess/report.ts` |
| Make and check puzzles | Stockfish: one move must be clearly best | `src/lib/chess/puzzles.ts` |
| Explain in words | Your Ollama model. A sentence that names a move the engine didn't find is dropped | `src/lib/coach.ts`, `ollama.ts` |
| Keep your games | Your browser's storage (IndexedDB) | `src/lib/store.ts` |

The AI model never judges a chess position. The engine does.

## Put it online

`pnpm build` writes a plain website to `out/`. Any static host can serve it. Set the public address first, so link previews
work, and serve it from the root of a domain:

```bash
NEXT_PUBLIC_SITE_URL=https://your-site.example pnpm build
pnpm start   # try the built site on http://localhost:2180
```

On Netlify, import the repository and deploy: `netlify.toml` has the settings, and the address is found by itself.

If you publish a changed version, point `src/lib/site.ts` at your own source code. The licence asks for that.

## Help out

Bug reports, ideas and code are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Good places to begin:

- Read lost games from Lichess, not only chess.com
- More languages
- Try it in Safari, Firefox and on phones, and report what breaks

## Privacy

Your games stay in your browser. Your browser asks chess.com for the player you name, and your own Ollama for the coach's
words. No cookies, no analytics. See [the privacy page](src/app/privacy/page.tsx).

## Licence

[GPL-3.0-or-later](LICENSE). You may use, change and share it. If you share a version, share its source under the same licence.

It includes other people's work, listed in [THIRD_PARTY.md](THIRD_PARTY.md), above all [Stockfish](https://stockfishchess.org).

Blunderwood isn't made by, approved by or connected to Chess.com.
