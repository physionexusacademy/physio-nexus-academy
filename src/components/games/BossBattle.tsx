"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Share2 } from "lucide-react";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import { BOSS_HP, PLAYER_HP, RUN_BOSSES, bossScore, dealHand, makeRun, newFight, play, type Boss, type BossData, type Fight, type Rating } from "@/lib/games/boss-logic";
import { rng } from "@/lib/games/common";
import BossStage, { type Cue } from "./three/BossStage";

type Phase = "ready" | "fight" | "boss-end" | "over";
type Done = { boss: Boss; won: boolean; points: number };

export default function BossBattle() {
  const { tx, ur } = useTx();
  const { good, bad, beep, Toggle } = useBeep();
  const [data, setData] = useState<BossData | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>("ready");
  const [run, setRun] = useState<Boss[]>([]);
  const [bi, setBi] = useState(0);
  const [fight, setFight] = useState<Fight | null>(null);
  const [hand, setHand] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ rating: Rating; card: string } | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [boardKey, setBoardKey] = useState(0);
  const [best, setBest] = useState(0);
  const [shake, setShake] = useState(false);
  const [cue, setCue] = useState<Cue>(null);
  const [dead, setDead] = useState(false);
  const r = useRef<() => number>(() => Math.random());
  const L = (b: { en: string; ur: string }) => (ur ? b.ur : b.en);

  useEffect(() => { fetch("/games-data/bosses.json").then((x) => (x.ok ? x.json() : Promise.reject())).then(setData).catch(() => setFailed(true)); setBest(loadStore().best["boss-battle"] ?? 0); }, []);

  const begin = (boss: Boss, d: BossData) => { setFight(newFight(boss)); setHand(dealHand(boss, d.cards, r.current)); setMsg(null); setCue(null); setDead(false); setPhase("fight"); };
  const start = () => {
    if (!data) return;
    r.current = rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    const rn = makeRun(data, (Date.now() ^ (Math.random() * 1e9)) >>> 0);
    const want = new URLSearchParams(window.location.search).get("boss"); // ?boss=achilles lets teachers jump to one condition
    const pick = want ? data.bosses.find((b) => b.id === want) : null;
    if (pick) rn[0] = pick;
    setRun(rn); setBi(0); setScore(0); setDone([]); begin(rn[0], data);
  };
  const choose = (id: string) => {
    if (!fight || !data || fight.over) return;
    const res = play(fight, id);
    setFight(res.fight); setMsg({ rating: res.rating, card: id }); setCue({ n: Date.now(), rating: res.rating });
    if (res.fight.won) setTimeout(() => setDead(true), 350);
    if (res.rating === "strong" || res.rating === "ok") good(); else bad();
    if (res.rating === "harmful" || res.rating === "redflag") { setShake(true); setTimeout(() => setShake(false), 400); }
    if (res.fight.over) {
      const pts = bossScore(res.fight);
      setScore((s) => s + pts); setDone((d) => [...d, { boss: res.fight.boss, won: res.fight.won, points: pts }]);
      if (res.fight.won) beep(880, 160); 
      setTimeout(() => setPhase("boss-end"), 900);
    } else setHand(dealHand(res.fight.boss, data.cards, r.current, hand.filter((h) => h !== id)));
  };
  const nextBoss = () => {
    const last = done[done.length - 1];
    if (!last.won || bi + 1 >= RUN_BOSSES) { setPhase("over"); setBest((b) => Math.max(b, score)); return; }
    setBi(bi + 1); begin(run[bi + 1], data!);
  };
  if (failed) return <p className="gm-err">{tx("The game could not load. Please check your connection and try again.", "Game load nahi hui. Connection check karke dobara koshish karein.")}</p>;
  const card = (id: string) => data!.cards.find((c) => c.id === id)!;
  const boss = fight?.boss;
  const share = () => shareScore(`⚔️ Disease Boss Battle on PNA: ${score} points, ${done.filter((d) => d.won).length}/${RUN_BOSSES} bosses beaten. Can you beat my treatment plan?`);
  const lines = (m: { rating: Rating; card: string }, b: Boss) => {
    const why = b.why[m.card] ?? b.why.refer;
    switch (m.rating) {
      case "strong": return { cls: "gm-ok", head: b.red ? tx("Correct! Urgent referral.", "Bilkul sahi! Fori referral.") : tx("Strong choice! −4 boss HP", "Zabardast intikhab! −4 boss HP"), body: why ? L(why) : "" };
      case "ok": return { cls: "gm-ok", head: tx("Helps a little: −2 boss HP", "Thori madad: −2 boss HP"), body: tx("A reasonable extra, but not the main treatment for this problem.", "Maqool izafa hai, magar is masle ka asal ilaaj nahi.") };
      case "weak": return { cls: "gm-fine", head: tx("Little effect here", "Yahan zyada asar nahi"), body: tx("Not harmful, but it will not change the outcome much. Pick something with better evidence.", "Nuksan nahi, magar nateeje par zyada asar nahi. Behtar saboot wala ilaaj chunein.") };
      case "harmful": return { cls: "gm-err", head: tx("Harmful! −3 patient health, boss heals", "Nuksan deh! −3 mareez ki sehat, boss theek hota hai"), body: why ? L(why) : "" };
      default: return { cls: "gm-err", head: tx("Dangerous! This is a red-flag patient (−5 health)", "Khatarnak! Ye red-flag mareez hai (−5 sehat)"), body: L(b.why.refer) };
    }
  };

  return (
    <div className="gm-wrap">
      <div className="gm-hud">
        <span className="gm-chip"><b>{score}</b> {tx("points", "points")}</span>
        <span className="gm-chip">{tx("Boss", "Boss")} {Math.min(bi + 1, RUN_BOSSES)}/{RUN_BOSSES}</span>
        <Toggle />
      </div>
      {phase === "ready" && (
        <div className="gm-card">
          <h2>{tx("Disease Boss Battle", "Disease Boss Battle")}</h2>
          <ol className="gm-list">
            <li>{tx("Each boss is a real condition. Read the patient story.", "Har boss aik asal bimari hai. Mareez ki kahani parhein.")}</li>
            <li>{tx("Play one treatment card per turn. Strong evidence hits hard (−4), a helpful extra hits a little (−2).", "Har bari aik ilaaj ka card chalein. Mazboot saboot wala zor se lagta hai (−4), madadgar izafa thora (−2).")}</li>
            <li>{tx("Harmful cards hurt the patient and heal the boss. Red-flag patients need urgent referral, nothing else.", "Nuksan deh cards mareez ko takleef dete aur boss ko theek karte hain. Red-flag mareez ko sirf fori referral chahiye.")}</li>
            <li>{tx("5 bosses. Lose all patient health and the run ends.", "5 bosses. Mareez ki poori sehat khatam to run khatam.")}</li>
          </ol>
          <button type="button" className="gm-btn hot" disabled={!data} onClick={start}>{data ? tx("Start", "Shuru karein") : tx("Loading…", "Load ho raha hai…")}</button>
          {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
        </div>
      )}
      {data && boss && fight && (phase === "fight" || phase === "boss-end") && (
        <>
          <div className={`gm-card gm-boss${shake ? " gm-shake" : ""}`}>
            <BossStage bossId={boss.id} emoji={boss.emoji} hp={fight.hp / BOSS_HP} health={fight.health / PLAYER_HP} cue={cue} defeated={dead} label={`${L(boss.nick)}: ${L(boss.name)}`} />
            <div className="gm-boss-top"><span className="gm-boss-em" aria-hidden="true">{boss.emoji}</span><div><h2>{L(boss.nick)}</h2><p className="gm-fine">{L(boss.name)}{boss.red && <b className="gm-redtag"> · {tx("RED FLAG", "RED FLAG")}</b>}</p></div></div>
            <p>{L(boss.story)}</p>
            <div className="gm-bars">
              <label>{tx("Boss HP", "Boss HP")} {fight.hp}/{BOSS_HP}<progress className="gm-bar bad" max={BOSS_HP} value={fight.hp} /></label>
              <label>{tx("Patient health", "Mareez ki sehat")} {fight.health}/{PLAYER_HP}<progress className="gm-bar good" max={PLAYER_HP} value={fight.health} /></label>
            </div>
          </div>
          {msg && (() => { const m = lines(msg, boss); return <div className="gm-card" aria-live="polite"><p className={m.cls}><b>{card(msg.card).emoji} {L(card(msg.card).name)}: {m.head}</b></p><p>{m.body}</p></div>; })()}
          {phase === "fight" && !fight.over && (
            <div className="gm-hand" role="group" aria-label={tx("Your treatment cards", "Aap ke ilaaj ke cards")}>
              {hand.map((id) => { const c = card(id); return <button key={id} type="button" onClick={() => choose(id)}><span className="em" aria-hidden="true">{c.emoji}</span><b>{L(c.name)}</b><small>{L(c.desc)}</small></button>; })}
            </div>
          )}
          {phase === "boss-end" && (
            <div className="gm-card">
              <h3>{fight.won ? tx("Boss beaten!", "Boss haar gaya!") : tx("The patient was overwhelmed", "Mareez par bojh ghalib aa gaya")} <span className="gm-ok">+{done[done.length - 1]?.points ?? 0}</span></h3>
              <p>{L(boss.teach)}</p>
              <button type="button" className="gm-btn hot" onClick={nextBoss}>{fight.won && bi + 1 < RUN_BOSSES ? tx("Next boss", "Agla boss") : tx("See my result", "Mera result dekhein")}</button>
            </div>
          )}
        </>
      )}
      {phase === "over" && data && (
        <>
          <div className="gm-card">
            <h2>{done.every((d) => d.won) && done.length === RUN_BOSSES ? tx("All bosses beaten!", "Tamam bosses haar gaye!") : tx("Run finished", "Run mukammal")}</h2>
            <p><b style={{ fontSize: "1.6rem" }}>{score}</b> {tx("points", "points")}</p>
            <div className="gm-row">
              <button type="button" className="gm-btn hot" onClick={start}><RotateCcw aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Play again", "Dobara khelein")}</button>
              <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
            </div>
            <ScoreSubmit game="boss-battle" score={score} onPosted={() => setBoardKey((k) => k + 1)} />
          </div>
          <div className="gm-card gm-learn">
            <h3>{tx("What you faced", "Aap ka samna kis se hua")}</h3>
            <table><tbody>{done.map((d, k) => <tr key={k} className={d.won ? "" : "miss"}><td>{d.boss.emoji} {L(d.boss.name)}</td><td>{d.won ? "✔" : "✘"}</td><td>{d.points}</td></tr>)}</tbody></table>
            <p className="gm-fine">{tx("Open the Learn section for lessons on each of these conditions.", "In bimariyon ke lessons ke liye Learn section dekhein.")}</p>
          </div>
        </>
      )}
      <GameBoard game="boss-battle" refreshKey={boardKey} />
      <p className="gm-disc">{tx("Learning game. Card ratings are simplified from current clinical guidance and trials. Real patients need an individual assessment and clinical judgement, and red flags always need medical review.", "Seekhne ka khel. Cards ki rating maujooda clinical guidance aur trials se aasaan ki gayi hai. Asal mareez ko infiradi assessment aur clinical faisla chahiye, aur red flags ko hamesha medical review chahiye.")}</p>
    </div>
  );
}
