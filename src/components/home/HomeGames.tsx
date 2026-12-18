import { Activity, ArrowRight, Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import "./home-games.css";

/** Homepage: the three arcade learning games. Plain server markup, no game code here (engines load on their own pages). */
export function HomeGames() {
  return (
    <section className="hgm" aria-labelledby="hgm-title" data-pna-home-games="v1">
      <div className="container-content">
        <details className="hgm-box">
          <summary className="hgm-main">
            <span className="hgm-orb" aria-hidden="true">🎮</span>
            <span className="hgm-main-text">
              <span className="hgm-badge"><Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" /> <Ur en="Free · 10 games" ur="Free · 10 games" /></span>
              <strong id="hgm-title"><Ur en="PNA Games" ur="PNA Games" /></strong>
              <span className="hgm-sub"><Ur en="Learn by playing: nerves, fractures, red flags and more. Tap to open." ur="Khelte khelte seekhein: nerves, fractures, red flags aur bohat kuch. Kholne ke liye tap karein." /></span>
            </span>
            <span className="hgm-open" aria-hidden="true"><span className="hgm-open-t"><Ur en="Play now" ur="Abhi khelein" /></span><span className="hgm-chev">▾</span></span>
          </summary>
          <div className="hgm-grid">
            <a className="hgm-tile" style={{ "--c": "#facc15" } as React.CSSProperties} href="/games/nerve-runner"><span className="hgm-em" aria-hidden="true">⚡</span><h3>Nerve Runner</h3><p><Ur en="Run down the nerve and steer to the right one for each muscle or sign." ur="Nerve mein daudein aur har muscle ya sign ke liye sahi nerve chunein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" style={{ "--c": "#fb7185" } as React.CSSProperties} href="/games/red-flag-rush"><span className="hgm-em" aria-hidden="true">🚨</span><h3>Red Flag Rush</h3><p><Ur en="Triage at speed: for each patient story steer into emergency today, doctor this week, or safe to treat here." ur="Tez triage: har mareez ki kahani ke liye aaj emergency, is hafte doctor, ya yahan ilaaj chunein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" style={{ "--c": "#fb923c" } as React.CSSProperties} href="/games/fracture-lane"><span className="hgm-em" aria-hidden="true">🦴</span><h3>Fracture Fast-Lane</h3><p><Ur en="Speed through the bone corridor and steer to the right fracture for each injury, mechanism or X-ray clue." ur="Haddi ke corridor mein daudein aur har chot, mechanism ya X-ray clue ke liye sahi fracture chunein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" style={{ "--c": "#a78bfa" } as React.CSSProperties} href="/games/dermatome-dash"><span className="hgm-em" aria-hidden="true">🧭</span><h3>Dermatome Dash</h3><p><Ur en="Race down the spine and steer to the right spinal level for each skin, muscle, reflex or clinical clue." ur="Reedh mein daudein aur har jild, muscle, reflex ya clinical clue ke liye sahi spinal level chunein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" style={{ "--c": "#f87171" } as React.CSSProperties} href="/games/boss-battle"><span className="hgm-em" aria-hidden="true">⚔️</span><h3>Disease Boss Battle</h3><p><Ur en="Choose the right treatment cards to beat each condition. Avoid the harmful ones." ur="Har bimari ko harane ke liye sahi ilaaj ke cards chunein. Nuksan deh se bachein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" style={{ "--c": "#38bdf8" } as React.CSSProperties} href="/games/neuro-clinic"><span className="hgm-em" aria-hidden="true">🧠</span><h3>Neuro Exam</h3><p><Ur en="Examine a 3D patient: power, dermatomes and reflexes. Find the nerve root level." ur="3D mareez ka muaina: taqat, dermatomes aur reflexes. Nerve root level dhoondein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" style={{ "--c": "#4ade80" } as React.CSSProperties} href="/games/muscle-snap"><span className="hgm-em" aria-hidden="true">💪</span><h3>Muscle Snap</h3><p><Ur en="Tap each muscle's origin and insertion on a 3D patient before time runs out." ur="Waqt khatam hone se pehle 3D mareez par muscle ka origin aur insertion tap karein." /></p></a>
            <a className="hgm-tile" style={{ "--c": "#fbbf24" } as React.CSSProperties} href="/games/special-test-master"><span className="hgm-em" aria-hidden="true">🏆</span><h3>Special Test Master</h3><p><Ur en="Name the special test from the clue. Climb from Student to Master." ur="Clue se special test ka naam batayein. Student se Master tak pohanchein." /></p></a>
            <a className="hgm-tile" style={{ "--c": "#2dd4bf" } as React.CSSProperties} href="/games/clinic-tycoon"><span className="hgm-em" aria-hidden="true">🏥</span><h3>Clinic Tycoon</h3><p><Ur en="Run a clinic for 14 days: right treatments, red flags, reputation and upgrades." ur="14 din clinic chalayein: sahi ilaaj, red flags, reputation aur upgrades." /></p></a>
            <a className="hgm-tile" style={{ "--c": "#e879f9" } as React.CSSProperties} href="/games/chain-reaction"><span className="hgm-em" aria-hidden="true">🔗</span><h3>Chain Reaction</h3><p><Ur en="Test a 3D patient and find the root joint behind the pain." ur="3D mareez ko test karein aur dard ke peeche root joint dhoondein." /></p></a>
          </div>
          <a className="hgm-all" href="/games"><Ur en="See all games and leaderboards" ur="Tamam games aur leaderboards dekhein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
        </details>
        <details className="hgm-box hgm-rehab">
          <summary className="hgm-main">
            <span className="hgm-orb" aria-hidden="true">🏃</span>
            <span className="hgm-main-text">
              <span className="hgm-badge"><Activity className="h-3.5 w-3.5" aria-hidden="true" /> <Ur en="Camera · 9 games" ur="Camera · 9 games" /></span>
              <strong><Ur en="Rehab Games" ur="Rehab Games" /></strong>
              <span className="hgm-sub"><Ur en="Exercise by playing: your camera is the controller. Shoulder, neck, back, hip, knee, balance and hand." ur="Khelte khelte exercise: camera hi controller hai. Kandha, gardan, kamar, hip, ghutna, balance aur haath." /></span>
            </span>
            <span className="hgm-open" aria-hidden="true"><span className="hgm-open-t"><Ur en="Play now" ur="Abhi khelein" /></span><span className="hgm-chev">▾</span></span>
          </summary>
          <div className="hgm-grid">
            <a className="hgm-tile" href="/rehab-games/star-catcher" style={{ "--c": "#facc15" } as React.CSSProperties}><span className="hgm-em" aria-hidden="true">⭐</span><h3>Star Catcher</h3><p><Ur en="Shoulder exercise. Play it with your camera." ur="Shoulder ki exercise. Camera se khelein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" href="/rehab-games/balloon-neck" style={{ "--c": "#38bdf8" } as React.CSSProperties}><span className="hgm-em" aria-hidden="true">🎈</span><h3>Balloon Neck</h3><p><Ur en="Neck exercise. Play it with your camera." ur="Neck ki exercise. Camera se khelein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" href="/rehab-games/surf-lean" style={{ "--c": "#2dd4bf" } as React.CSSProperties}><span className="hgm-em" aria-hidden="true">🏄</span><h3>Surf Lean</h3><p><Ur en="Back exercise. Play it with your camera." ur="Back ki exercise. Camera se khelein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" href="/rehab-games/beam-ducker" style={{ "--c": "#a78bfa" } as React.CSSProperties}><span className="hgm-em" aria-hidden="true">🛡️</span><h3>Beam Ducker</h3><p><Ur en="Knee exercise. Play it with your camera." ur="Knee ki exercise. Camera se khelein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" href="/rehab-games/tightrope" style={{ "--c": "#fb7185" } as React.CSSProperties}><span className="hgm-em" aria-hidden="true">🎪</span><h3>Tightrope</h3><p><Ur en="Balance exercise. Play it with your camera." ur="Balance ki exercise. Camera se khelein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" href="/rehab-games/side-kick" style={{ "--c": "#4ade80" } as React.CSSProperties}><span className="hgm-em" aria-hidden="true">⚽</span><h3>Side Kick</h3><p><Ur en="Hip exercise. Play it with your camera." ur="Hip ki exercise. Camera se khelein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" href="/rehab-games/march-parade" style={{ "--c": "#fb923c" } as React.CSSProperties}><span className="hgm-em" aria-hidden="true">🥁</span><h3>March Parade</h3><p><Ur en="Hip exercise. Play it with your camera." ur="Hip ki exercise. Camera se khelein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" href="/rehab-games/piano-pinch" style={{ "--c": "#e879f9" } as React.CSSProperties}><span className="hgm-em" aria-hidden="true">🎹</span><h3>Piano Pinch</h3><p><Ur en="Hand exercise. Play it with your camera." ur="Hand ki exercise. Camera se khelein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
            <a className="hgm-tile" href="/rehab-games/fist-fireworks" style={{ "--c": "#f472b6" } as React.CSSProperties}><span className="hgm-em" aria-hidden="true">🎆</span><h3>Fist Fireworks</h3><p><Ur en="Hand exercise. Play it with your camera." ur="Hand ki exercise. Camera se khelein." /></p><span className="hgm-go"><Ur en="Play" ur="Khelein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></a>
          </div>
          <a className="hgm-all" href="/rehab-games"><Ur en="Open Rehab Games" ur="Rehab Games kholein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
        </details>
      </div>
    </section>
  );
}
