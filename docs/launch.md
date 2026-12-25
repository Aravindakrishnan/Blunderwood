# Launching Blunderwood

## Product Hunt text
**Name:** Blunderwood
**Tagline:** Turn the chess games you lost into puzzles

**Description:** Give your chess.com name. Blunderwood goes through your last losses with a chess engine, finds the move that
lost each game, shows the habit behind it, and makes as many puzzles as you want from your own positions. A coach
explains each mistake if you connect a model on your own computer. Free, open source, no account.

**First comment:** I kept losing the same way and couldn't see it: one game never shows you a habit. So I made Blunderwood. It
puts your losses side by side and shows which mistake decides your games, then you practise exactly that. The engine
(Stockfish) does all the judging; the language model only explains, and anything it says that the engine didn't find is
left out. I'd love to know which habit it finds for you, and whether you agree.

(Make the first comment your own: it should only say what is true for you.)

## Pictures
`pnpm pictures [address] [playwright-core folder]` makes five gallery pictures (1270x760, double size) and the thumbnail in
`launch/`, and the link preview in `src/app/`.

## Before it goes public
- [ ] Ask legal@chess.com for written permission. Their user agreement limits game data to personal, non-commercial use, and
      limits automated tools. Keep the "isn't connected to Chess.com" line.
- [ ] Put it on a static host and set `NEXT_PUBLIC_SITE_URL` to its address when building.
- [ ] Check the name Blunderwood in the trademark registers. On 2026-12-25 a web search found no chess app with it;
      blunderwood.com is taken, blunderwood.app had no owner.
- [ ] Try it in Safari, Firefox and on a real phone.
- [ ] On the public address, connect the coach once, following the app's own steps.
- [ ] On GitHub: turn on private vulnerability reporting, and add a description, topics and the website link.
