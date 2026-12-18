import { ArrowRight, Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import "./home-games.css";

/** Homepage: the three arcade learning games. Plain server markup, no game code here (engines load on their own pages). */
export function HomeGames() {
  return (
    <section className="hgm" aria-labelledby="hgm-title" data-pna-home-games="v1">
      <div className="container-content">
        <div className="hgm-head">
          <span className="hgm-badge"><Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" /> <Ur en="PNA Games · Free" ur="PNA Games · Free" /></span>
          <h2 id="hgm-title"><Ur en="Learn by playing" ur="Khelte khelte seekhein" /></h2>
          <p><Ur en="Ten quick games built on real clinical content. Beat your best, climb the leaderboard and challenge a friend." ur="Asal clinical content par bane das tez games. Apna best todein, leaderboard par chadhein aur dost ko challenge karein." /></p>
        </div>
        <div className="hgm-grid">
          <a className="hgm-tile" href="/games/nerve-runner"><span className="hgm-em" aria-hidden="true">⚡</span><h3>Nerve Runner</h3><p><Ur en="Run down the nerve and steer to the right one for each muscle or sign." ur="Nerve mein daudein aur har muscle ya sign ke liye sahi nerve chunein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
          <a className="hgm-tile" href="/games/red-flag-rush"><span className="hgm-em" aria-hidden="true">🚨</span><h3>Red Flag Rush</h3><p><Ur en="Triage at speed: for each patient story steer into emergency today, doctor this week, or safe to treat here." ur="Tez triage: har mareez ki kahani ke liye aaj emergency, is hafte doctor, ya yahan ilaaj chunein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
          <a className="hgm-tile" href="/games/fracture-lane"><span className="hgm-em" aria-hidden="true">🦴</span><h3>Fracture Fast-Lane</h3><p><Ur en="Speed through the bone corridor and steer to the right fracture for each injury, mechanism or X-ray clue." ur="Haddi ke corridor mein daudein aur har chot, mechanism ya X-ray clue ke liye sahi fracture chunein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
          <a className="hgm-tile" href="/games/dermatome-dash"><span className="hgm-em" aria-hidden="true">🧭</span><h3>Dermatome Dash</h3><p><Ur en="Race down the spine and steer to the right spinal level for each skin, muscle, reflex or clinical clue." ur="Reedh mein daudein aur har jild, muscle, reflex ya clinical clue ke liye sahi spinal level chunein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
          <a className="hgm-tile" href="/games/boss-battle"><span className="hgm-em" aria-hidden="true">⚔️</span><h3>Disease Boss Battle</h3><p><Ur en="Choose the right treatment cards to beat each condition. Avoid the harmful ones." ur="Har bimari ko harane ke liye sahi ilaaj ke cards chunein. Nuksan deh se bachein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
          <a className="hgm-tile" href="/games/neuro-clinic"><span className="hgm-em" aria-hidden="true">🧠</span><h3>Neuro Exam</h3><p><Ur en="Examine a 3D patient: power, dermatomes and reflexes. Find the nerve root level." ur="3D mareez ka muaina: taqat, dermatomes aur reflexes. Nerve root level dhoondein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
          <a className="hgm-tile" href="/games/muscle-snap"><span className="hgm-em" aria-hidden="true">💪</span><h3>Muscle Snap</h3><p><Ur en="Tap each muscle's origin and insertion on a 3D patient before time runs out." ur="Waqt khatam hone se pehle 3D mareez par muscle ka origin aur insertion tap karein." /></p></a>
          <a className="hgm-tile" href="/games/special-test-master"><span className="hgm-em" aria-hidden="true">🏆</span><h3>Special Test Master</h3><p><Ur en="Name the special test from the clue. Climb from Student to Master." ur="Clue se special test ka naam batayein. Student se Master tak pohanchein." /></p></a>
          <a className="hgm-tile" href="/games/clinic-tycoon"><span className="hgm-em" aria-hidden="true">🏥</span><h3>Clinic Tycoon</h3><p><Ur en="Run a clinic for 14 days: right treatments, red flags, reputation and upgrades." ur="14 din clinic chalayein: sahi ilaaj, red flags, reputation aur upgrades." /></p></a>
          <a className="hgm-tile" href="/games/chain-reaction"><span className="hgm-em" aria-hidden="true">🔗</span><h3>Chain Reaction</h3><p><Ur en="Test a 3D patient and find the root joint behind the pain." ur="3D mareez ko test karein aur dard ke peeche root joint dhoondein." /></p></a>
        </div>
      </div>
    </section>
  );
}
