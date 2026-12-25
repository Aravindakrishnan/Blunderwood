import { Check } from "lucide-react";
import Link from "next/link";
import { SAMPLES } from "@/lib/samples";
import { REPO } from "@/lib/site";
import { ButtonLink } from "@/components/button";
import { GitHubMark } from "@/components/github-mark";
import { Piece } from "@/components/pieces";
import { ProductHunt } from "@/components/product-hunt";
import { Board3D } from "@/scene/board-3d";
import { ThemeToggle } from "@/ui/theme-toggle";
import { NameForm } from "./name-form";
import { ReviewDemo } from "./review-demo";
import { PuzzleDemo } from "./puzzle-demo";
import { ReportDemo } from "./report-demo";
import s from "./landing.module.css";

const QUESTIONS = [
  ["Do I give my chess.com password?", "No, only your name. chess.com lists every player's finished games in public, and Blunderwood reads that list."],
  ["Who finds the mistakes, an AI?", "No. Stockfish, a chess engine far stronger than any human, finds them and checks every puzzle. A language model only puts the findings into words. If it names a move the engine didn't, that sentence is left out."],
  ["Do I need an AI model?", "No. The report, the charts and the puzzles work without one. With a model on your own computer, through the free app Ollama, you also get a coach who explains each mistake."],
  ["Is it free?", "Yes. It is open source, so anyone can read the code, change it or help improve it. The project is on GitHub, linked at the top and bottom of this page."],
  ["What do I need to run it?", "Only a browser. The chess engine runs inside the page. The coach is extra, and needs Ollama on your computer."],
  ["Where are my games kept?", "In your browser, on your device. There is no account and no server that collects them. You can save a backup or delete everything at any time."],
  ["How are the puzzles made?", "First from moves you missed, then from chances your opponents had. After that Blunderwood plays on from your real positions until the engine finds a new spot with one right answer."],
  ["Does it work with Lichess?", "Not for a whole list of games yet. It reads standard games from chess.com, up to 50 losses at a time and two years back. A single game from any site can be added as a PGN."],
];

export function Landing() {
  const hero = SAMPLES.games.find((g) => g.review.game.id === "immortal")!;
  return (
    <div data-landing className={s.page}>
      <header className={s.header}>
        <div className={s.bar}>
          <a href="#top" className={s.logo}><span><Piece type="n" color="b" /></span>Blunderwood</a>
          <nav aria-label="Page"><a href="#review">The review</a><a href="#puzzles">Puzzles</a><a href="#coach">The coach</a><a href="#questions">Questions</a><a href={REPO} target="_blank" rel="noopener noreferrer"><GitHubMark />GitHub</a></nav>
          <div className={s.actions}><ThemeToggle /><ButtonLink href="/app" className={s.open}>Open app</ButtonLink></div>
        </div>
      </header>
      <main id="top">
        <section className={s.hero}>
          <div className={s.heroText}>
            <h1>Every game you lost is a <span className="pixel-word">puzzle</span></h1>
            <p className={s.lead}>Blunderwood finds the move that lost each game, shows you the habit behind it, and makes puzzles from your own positions.</p>
            <NameForm id="hero-name" />
            <p className={s.note}>Free and <a href={REPO} target="_blank" rel="noopener noreferrer"><GitHubMark size={16} className={s.mark} />open source on GitHub</a>. No password, no account. On the board: the Immortal Game, London 1851, from the loser&apos;s side.</p>
            <ProductHunt className={s.hunt} />
          </div>
          <div className={s.scene}><Board3D review={hero.review} from={33} who="Kieseritzky" /></div>
        </section>

        <section id="review" className={s.band}>
          <div className={s.wrap}>
            <div className={s.intro}>
              <h2>See the exact move that lost it</h2>
              <p>Three famous games of the 1850s, seen from the side that lost. This is Blunderwood&apos;s real review of them. Click a mistake and look for yourself.</p>
            </div>
            <ReviewDemo />
          </div>
        </section>

        <div className="checks" style={{ "--check-a": "var(--background)", "--check-b": "var(--field)" } as React.CSSProperties} />
        <section id="puzzles" className={`${s.band} ${s.field}`}>
          <div className={s.wrap}><PuzzleDemo /></div>
        </section>
        <div className="checks" style={{ "--check-a": "var(--muted)", "--check-b": "var(--field)" } as React.CSSProperties} />

        <section className={`${s.band} ${s.stone}`}>
          <div className={s.wrap}>
            <div className={s.intro}>
              <h2>Losses have a pattern. Here it is</h2>
              <p>One game tells you little. Put side by side, your losses show the habit to work on first.</p>
            </div>
            <ReportDemo />
          </div>
        </section>

        <section id="coach" className={s.band}>
          <div className={`${s.wrap} ${s.coach}`}>
            <div className={s.intro}>
              <h2>A coach, if you want one</h2>
              <p>The engine says what went wrong. The coach says why, in plain words. You decide whether to use one, and which model it is.</p>
            </div>
            <div className={s.pair}>
              <article>
                <h3>Without a coach</h3>
                <ul>
                  <li><Check /> Nothing to install, it all runs in your browser</li>
                  <li><Check /> Every mistake, with the better move shown on the board</li>
                  <li><Check /> Your habits, and as many puzzles as you want</li>
                </ul>
              </article>
              <article>
                <h3>With a model on your computer</h3>
                <ul>
                  <li><Check /> Runs with Ollama, free and without an account</li>
                  <li><Check /> Your games and mistakes stay with you</li>
                  <li><Check /> Small models can be vague about chess, so the engine&apos;s facts always stand beside them</li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        <div className="checks" style={{ "--check-a": "var(--background)", "--check-b": "#131313" } as React.CSSProperties} />
        <section id="questions" className={`${s.band} ${s.night}`}>
          <div className={`${s.wrap} ${s.narrow}`}>
            <h2>Questions</h2>
            <div className={s.faq}>{QUESTIONS.map(([q, a]) => <details key={q} name="faq"><summary>{q}</summary><p>{a}</p></details>)}</div>
          </div>
        </section>
        <div className="checks" style={{ "--check-a": "#131313", "--check-b": "var(--gold)" } as React.CSSProperties} />
        <section className={`${s.band} ${s.gold}`}>
          <div className={`${s.wrap} ${s.last}`}>
            <h2>Your last loss is waiting</h2>
            <p>Ten games take about half a minute.</p>
            <NameForm id="last-name" />
          </div>
        </section>
      </main>
      <footer className={s.footer}>
        <div className={s.wrap}>
          <div className={s.words}>
            <p>Blunderwood isn&apos;t made by, approved by or connected to Chess.com.</p>
            <p>It&apos;s free and open source under the GPL. <a href={REPO} target="_blank" rel="noopener noreferrer"><GitHubMark size={16} className={s.mark} />See it on GitHub</a>, and read about <Link href="/privacy">privacy</Link>.</p>
            <p>It uses <a href="https://stockfishchess.org" target="_blank" rel="noopener noreferrer">Stockfish</a>, also under the GPL. <a href="/engine/Copying.txt" target="_blank">Licence</a> and <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener noreferrer">source</a>.</p>
          </div>
          <ProductHunt className={s.hunt} />
        </div>
      </footer>
    </div>
  );
}
