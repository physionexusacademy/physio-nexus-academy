import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import "./games.css";

const url = "https://physionexusacademy.com/games";

export const metadata: Metadata = {
  title: "PNA Games | Physiotherapy Learning Games with Leaderboards",
  description: "Nerve Runner, Neuro Exam, Disease Boss Battle, Muscle Snap, Special Test Master, Clinic Tycoon and Chain Reaction: free arcade games that teach nerve supply, reflex grading and evidence-based treatment choices to physiotherapy students.",
  keywords: ["physiotherapy games", "nerve supply game", "reflex grading game", "physiotherapy treatment cards", "learn by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "PNA Games | Physio Nexus Academy", description: "Three free arcade games that teach nerves, reflexes and treatment choices.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "PNA Games | Physio Nexus Academy", description: "Three free arcade games that teach nerves, reflexes and treatment choices.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Learn physiotherapy by playing" ur="Physiotherapy khelte khelte seekhein" /></h1>
        <p><Ur en="Quick arcade games built on real clinical content. Each has its own leaderboard. They are learning games, not medical tools." ur="Asal clinical content par bane tez arcade games. Har game ka apna leaderboard hai. Ye seekhne ke games hain, tibbi tools nahi." /></p>
      </header>
      <div className="gm-wrap">
        <div className="gm-tiles">
          <Link className="gm-tile" href="/games/nerve-runner"><span className="em" aria-hidden="true">⚡</span><h2>Nerve Runner</h2><p><Ur en="Run down the nerve. Each gate names a muscle or a clinical sign: steer into the lane with the right nerve. Build a combo, keep your three lives." ur="Nerve mein daudein. Har gate par muscle ya clinical sign hota hai: sahi nerve wali lane mein jayein. Combo banayein, teen lives bachayein." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/red-flag-rush"><span className="em" aria-hidden="true">🚨</span><h2>Red Flag Rush</h2><p><Ur en="Triage at speed: for each patient story steer into emergency today, doctor this week, or safe to treat here." ur="Tez triage: har mareez ki kahani ke liye aaj emergency, is hafte doctor, ya yahan ilaaj chunein." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/fracture-lane"><span className="em" aria-hidden="true">🦴</span><h2>Fracture Fast-Lane</h2><p><Ur en="Speed through the bone corridor and steer to the right fracture for each injury, mechanism or X-ray clue." ur="Haddi ke corridor mein daudein aur har chot, mechanism ya X-ray clue ke liye sahi fracture chunein." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/dermatome-dash"><span className="em" aria-hidden="true">🧭</span><h2>Dermatome Dash</h2><p><Ur en="Race down the spine and steer to the right spinal level for each skin, muscle, reflex or clinical clue." ur="Reedh mein daudein aur har jild, muscle, reflex ya clinical clue ke liye sahi spinal level chunein." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/boss-battle"><span className="em" aria-hidden="true">⚔️</span><h2>Disease Boss Battle</h2><p><Ur en="Each boss is a real condition. Play the treatment cards the evidence supports, avoid the harmful ones and spot the red flags that need urgent referral." ur="Har boss aik asal bimari hai. Wo ilaaj ke cards chalein jin ka saboot hai, nuksan deh se bachein aur fori referral wale red flags pehchanein." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/neuro-clinic"><span className="em" aria-hidden="true">🧠</span><h2>Neuro Exam</h2><p><Ur en="Examine a 3D patient. Test muscle power (myotomes), pin-prick at key dermatome points and reflexes, then name the nerve root level. Fewer tests, more points." ur="3D mareez ka muaina karein. Muscle ki taqat (myotomes), key dermatome points par pin aur reflexes test karke nerve root level batayein. Kam tests, zyada points." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/muscle-snap"><span className="em" aria-hidden="true">💪</span><h2>Muscle Snap</h2><p><Ur en="Beat the clock on a 3D patient: tap where each muscle starts and ends, or name its action. Combos and three lives." ur="Waqt se pehle 3D mareez par tap karein ke muscle kahan se shuru aur kahan khatam hota hai, ya uska action batayein. Combo aur teen lives." /></p></Link>
          <Link className="gm-tile" href="/games/special-test-master"><span className="em" aria-hidden="true">🏆</span><h2>Special Test Master</h2><p><Ur en="Name the special test from a clinical clue, a positive sign or the technique. Climb from Student to Master." ur="Clinical clue, positive nishani ya tareeqe se special test ka naam batayein. Student se Master tak pohanchein." /></p></Link>
          <Link className="gm-tile" href="/games/clinic-tycoon"><span className="em" aria-hidden="true">🏥</span><h2>Clinic Tycoon</h2><p><Ur en="Run your own clinic for 14 days. Choose evidence-based treatments, refer red flags, earn reputation and upgrade." ur="14 din apna clinic chalayein. Saboot par mabni ilaaj chunein, red flags refer karein, reputation kamayein aur upgrade karein." /></p></Link>
          <Link className="gm-tile" href="/games/chain-reaction"><span className="em" aria-hidden="true">🔗</span><h2>Chain Reaction</h2><p><Ur en="Find where the problem really starts. Test the joints of a 3D patient and follow the kinetic chain from the root to the symptom." ur="Dekhein masla asal mein kahan se shuru hota hai. 3D mareez ke joints test karein aur kinetic chain ko root se symptom tak follow karein." /></p></Link>
        </div>
        <section className="mv-hub" aria-labelledby="mv-hub-t">
          <h2 id="mv-hub-t"><Ur en="Move games: play with your body" ur="Move games: apne jism se khelein" /></h2>
          <p><Ur en="Your camera watches your movement and turns it into the controller. Each game is a real rehab exercise: shoulder, neck, back, knee and balance. Video never leaves your device." ur="Camera aap ki harkat dekhta hai aur wahi controller ban jati hai. Har game asli rehab exercise hai: kandha, gardan, kamar, ghutna aur balance. Video aap ke device se bahar nahi jati." /></p>
          <div className="gm-tiles">
          <Link className="gm-tile" href="/games/move/star-catcher" style={{ "--c": "#facc15" } as React.CSSProperties}><span className="em" aria-hidden="true">⭐</span><h2>Star Catcher</h2><p><Ur en="Lift your arm to catch glowing stars. A shoulder exercise you play with your body and your camera." ur="Bazu uthakar chamakte taare pakrein. Kandhe ki exercise jo aap jism aur camera se khelte hain." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/move/balloon-neck" style={{ "--c": "#38bdf8" } as React.CSSProperties}><span className="em" aria-hidden="true">🎈</span><h2>Balloon Neck</h2><p><Ur en="Turn your head to pop balloons. A gentle neck rotation exercise game that watches you with your camera." ur="Sar ghuma kar gubbare phorein. Gardan ghumane ki narm exercise game jo camera se aap ko dekhti hai." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/move/surf-lean" style={{ "--c": "#2dd4bf" } as React.CSSProperties}><span className="em" aria-hidden="true">🏄</span><h2>Surf Lean</h2><p><Ur en="Lean side to side to ride the waves and collect coins. A trunk side-bend exercise game using your camera." ur="Side par jhukein, lehron par chalein aur sikke jama karein. Camera se chalne wali trunk side-bend exercise game." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/move/beam-ducker" style={{ "--c": "#a78bfa" } as React.CSSProperties}><span className="em" aria-hidden="true">🛡️</span><h2>Beam Ducker</h2><p><Ur en="Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera." ur="Chamakti beams ke neeche squat karein. Camera se gehrai aur ghutne ki position check karne wali squat game." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/games/move/tightrope" style={{ "--c": "#fb7185" } as React.CSSProperties}><span className="em" aria-hidden="true">🎪</span><h2>Tightrope</h2><p><Ur en="Balance on one leg and keep the ball on the rope. A single-leg balance exercise game that tracks your sway with your camera." ur="Aik taang par balance karein aur gend ko rassi par rakhein. Camera se aap ka hilna napne wali balance game." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          </div>
        </section>
        <p className="gm-card"><Ur en="Looking for something calmer?" ur="Kuch sukoon wala chahiye?" /> <Link className="gm-back" href="/mystery"><Ur en="Try today's Mystery Patient" ur="Aaj ka Mystery Patient khelein" /></Link></p>
      </div>
    </div>
  );
}
