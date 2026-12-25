# Helping with Blunderwood

Thank you. You don't have to be good at chess, or at code: a clear bug report helps too.

## Report a bug or suggest something

Open an [issue](https://github.com/Aravindakrishnan/Blunderwood-/issues). For a wrong review or puzzle, paste the game's PGN. For anything
else, say what you did, what you expected and which browser you use. Issues are public, so leave out anything private.

For a big change, open an issue before you write it, so nobody's work is wasted.

## Change the code

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm check    # lint, types and tests: run it before you open a pull request
```

1. Fork the repository and make a branch.
2. Make one change per pull request, with a test when it changes how something works.
3. Run `pnpm check`, and look at the page on a narrow (360 px) and a wide screen.
4. Open the pull request. Say what changes for the player, and add a picture if it's visible.

### Where things are

| Folder | What |
|---|---|
| `src/lib/chess/` | Chess with no user interface: PGN, engine, review, report, puzzles, sounds |
| `src/lib/` | The coach, Ollama, browser storage, and `use-blunderwood.ts`, which ties it together |
| `src/components/` | The app at `/app` |
| `src/landing/`, `src/scene/` | The front page and its 3D board |
| `src/ui/` | Small shared parts and the design tokens |
| `tests/` | Tests, run by Node with the real engine |
| `scripts/` | `samples` remakes the front page's demo, `pictures` takes screenshots, `serve` shows a built site |

### Rules that keep it honest

- **The engine judges, the model only explains.** Never show a model's opinion of a position as a fact.
- **Only the model the player picked.** No automatic switch, and nothing that costs money without a clear choice.
- **Games stay in the browser.** No analytics, no accounts, no server that collects anything.
- **Ask chess.com for one thing at a time**, and only for the player who was typed in.
- **Plain words.** A beginner should understand every sentence on the screen.
- **No borrowed looks.** Don't copy chess.com's or another site's pieces, colours, sounds or logos.

## Licence of your work

Blunderwood is GPL-3.0-or-later. By sending a change you agree to share it under that licence, and confirm it's yours to share.

Please also read the [code of conduct](CODE_OF_CONDUCT.md).
