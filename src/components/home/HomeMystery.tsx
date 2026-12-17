import { ArrowRight, Flame, Share2, Search } from "lucide-react";
import { Ur } from "@/components/Ur";
import "./home-mystery.css";

/** Homepage: the daily Mystery Patient game. A small, bold card: the hook is "one clue at a time" with a streak and a WhatsApp share. */
export function HomeMystery() {
  return (
    <section className="hmy" aria-labelledby="hmy-title" data-pna-home-mystery="v1">
      <div className="container-content">
        <div className="hmy-card">
          <div className="hmy-copy">
            <span className="hmy-badge"><Search className="h-3.5 w-3.5" aria-hidden="true" /> <Ur en="New every day · Free" ur="Roz naya · Free" /></span>
            <h2 id="hmy-title"><Ur en="Mystery Patient" ur="Mystery Patient" /> <span className="hmy-sub"><Ur en="Can you diagnose before the last clue?" ur="Kya aap aakhri clue se pehle tashkhees kar sakte hain?" /></span></h2>
            <p><Ur en="Six clues, one at a time. Every wrong guess unlocks the next one. Keep your streak, then send your score to a friend on WhatsApp and see if they can beat it." ur="Chhe clues, aik aik kar ke. Har ghalat guess agla clue kholta hai. Streak qaim rakhein, phir score WhatsApp par dost ko bhejein aur dekhein wo behtar kar pata hai." /></p>
            <div className="hmy-cta">
              <a href="/mystery" className="nx-btn nx-btn-primary"><Ur en="Play today's case" ur="Aaj ka case khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
              <span className="hmy-note"><Flame className="h-4 w-4" aria-hidden="true" /> <Ur en="Daily streak" ur="Roz ki streak" /></span>
              <span className="hmy-note"><Share2 className="h-4 w-4" aria-hidden="true" /> <Ur en="Share on WhatsApp" ur="WhatsApp par share" /></span>
            </div>
          </div>
          <ol className="hmy-demo" aria-hidden="true">
            <li><b>CLUE 1</b>A 42-year-old tailor…</li>
            <li><b>CLUE 2</b>Pins and needles, worse at night…</li>
            <li className="hmy-lock"><b>CLUE 3</b>🔒</li>
            <li className="hmy-score">🟥🟥🟩⬜⬜⬜ 3/6</li>
          </ol>
        </div>
      </div>
    </section>
  );
}
