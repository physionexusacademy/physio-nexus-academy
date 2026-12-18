import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import "../games/games.css";

const url = "https://physionexusacademy.com/rehab-games";
const description = "Rehab Games: free exercise games you play with your body. Your camera watches your shoulder, neck, back, hip, knee, balance and hand movements and turns them into the controller. Runs in your browser, video never leaves your device.";

export const metadata: Metadata = {
  title: "Rehab Games | Camera Exercise Games for Rehabilitation",
  description,
  keywords: ["rehab games", "physiotherapy exercise games", "camera exercise game", "shoulder exercise game", "balance exercise game", "hand therapy game", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Rehab Games | Physio Nexus Academy", description, url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Rehab Games | Physio Nexus Academy", description, images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Activity aria-hidden="true" /> <Ur en="Rehab Games" ur="Rehab Games" /></p>
        <h1><Ur en="Exercise by playing" ur="Khelte khelte exercise karein" /></h1>
        <p><Ur en="Your camera watches your movement and turns it into the controller. Every game is a real rehab exercise: shoulder, neck, back, hip, knee, balance and hand. Your video never leaves your device." ur="Camera aap ki harkat dekhta hai aur wahi controller ban jati hai. Har game asli rehab exercise hai: kandha, gardan, kamar, hip, ghutna, balance aur haath. Aap ki video device se bahar nahi jati." /></p>
        <Link className="gm-back" href="/games"><Ur en="PNA learning games" ur="PNA learning games" /></Link>
      </header>
      <div className="gm-wrap">
        <p className="gm-card"><Ur en="These are exercise-practice games, not a diagnosis or treatment. Move gently, stop if pain gets worse, and follow your physiotherapist's advice. Camera angles are estimates." ur="Ye exercise practice ki games hain, diagnosis ya ilaaj nahi. Aahista harkat karein, dard barhe to ruk jayein aur apne physiotherapist ki hidayat par chalein. Camera ke angles andaze hain." /></p>
        <div className="gm-tiles">
          <Link className="gm-tile" href="/rehab-games/star-catcher" style={{ "--c": "#facc15" } as React.CSSProperties}><span className="em" aria-hidden="true">⭐</span><h2>Star Catcher</h2><p><Ur en="Lift your arm to catch glowing stars. A shoulder exercise you play with your body and your camera." ur="Bazu uthakar chamakte taare pakrein. Kandhe ki exercise jo aap jism aur camera se khelte hain." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/rehab-games/balloon-neck" style={{ "--c": "#38bdf8" } as React.CSSProperties}><span className="em" aria-hidden="true">🎈</span><h2>Balloon Neck</h2><p><Ur en="Turn your head to pop balloons. A gentle neck rotation exercise game that watches your face with your camera." ur="Sar ghuma kar gubbare phorein. Gardan ghumane ki narm exercise game jo camera se aap ka chehra dekhti hai." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/rehab-games/surf-lean" style={{ "--c": "#2dd4bf" } as React.CSSProperties}><span className="em" aria-hidden="true">🏄</span><h2>Surf Lean</h2><p><Ur en="Lean side to side to ride the waves and collect coins. A trunk side-bend exercise game using your camera." ur="Side par jhukein, lehron par chalein aur sikke jama karein. Camera se chalne wali trunk side-bend exercise game." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/rehab-games/beam-ducker" style={{ "--c": "#a78bfa" } as React.CSSProperties}><span className="em" aria-hidden="true">🛡️</span><h2>Beam Ducker</h2><p><Ur en="Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera." ur="Chamakti beams ke neeche squat karein. Camera se gehrai aur ghutne ki position check karne wali squat game." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/rehab-games/tightrope" style={{ "--c": "#fb7185" } as React.CSSProperties}><span className="em" aria-hidden="true">🎪</span><h2>Tightrope</h2><p><Ur en="Balance on one leg and keep the ball on the rope. A single-leg balance exercise game that tracks your sway with your camera." ur="Aik taang par balance karein aur gend ko rassi par rakhein. Camera se aap ka hilna napne wali balance game." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/rehab-games/side-kick" style={{ "--c": "#4ade80" } as React.CSSProperties}><span className="em" aria-hidden="true">⚽</span><h2>Side Kick</h2><p><Ur en="Swing your leg out to the side to hit glowing balls. A hip abduction exercise game that measures your leg angle with your camera." ur="Taang side par jhula kar chamakti gendon ko lagayein. Hip abduction ki exercise game jo camera se taang ka angle napti hai." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/rehab-games/march-parade" style={{ "--c": "#fb923c" } as React.CSSProperties}><span className="em" aria-hidden="true">🥁</span><h2>March Parade</h2><p><Ur en="March on the spot and lift your knees to the drum. A hip flexion exercise game that measures knee lift with your camera." ur="Jagah par march karein aur dhol par ghutne uthayein. Hip flexion ki exercise game jo camera se ghutne ki uchai napti hai." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/rehab-games/piano-pinch" style={{ "--c": "#e879f9" } as React.CSSProperties}><span className="em" aria-hidden="true">🎹</span><h2>Piano Pinch</h2><p><Ur en="Touch your thumb to each finger to play piano notes. A hand opposition exercise game that watches your fingers with your camera." ur="Angoothe ko har ungli se milakar piano ke sur bajayein. Haath ki opposition exercise game jo camera se ungliyan dekhti hai." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/rehab-games/fist-fireworks" style={{ "--c": "#f472b6" } as React.CSSProperties}><span className="em" aria-hidden="true">🎆</span><h2>Fist Fireworks</h2><p><Ur en="Make a fist and open wide to light fireworks. A hand grip and release exercise game that measures your hand with your camera." ur="Mutthi banayein aur poora kholein, aatishbazi jalayein. Haath ke grip aur release ki exercise game jo camera se haath napti hai." /></p><span className="go"><Ur en="Play" ur="Khelein" /> →</span></Link>
          <Link className="gm-tile" href="/rehab-games/kegel-elevator" style={{ "--c": "#ec4899" } as React.CSSProperties}><span className="em" aria-hidden="true">🛗</span><h2>Kegel Elevator</h2><p><Ur en="Pelvic floor hold game: squeeze and lift as the lift rises. Timing and breath only." ur="Pelvic floor hold game: lift ke saath dabayein. Sirf waqt aur saans." /></p></Link>
          <Link className="gm-tile" href="/rehab-games/flick-beat" style={{ "--c": "#f472b6" } as React.CSSProperties}><span className="em" aria-hidden="true">💓</span><h2>Flick Beat</h2><p><Ur en="Pelvic floor quick-flick rhythm game. Timing only." ur="Pelvic floor quick-flick rhythm game. Sirf waqt." /></p></Link>
        </div>
      </div>
    </div>
  );
}
