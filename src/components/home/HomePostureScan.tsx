import { ArrowRight, Box, ShieldCheck } from "lucide-react";
import { Ur } from "@/components/Ur";
import "./home-posture.css";

/**
 * Homepage: the Full Posture Scan (four phone views on a 3D skeleton). A dark glowing card with a small animated picture that steps through
 * the four views. The button is a plain link (a full page load): the scan page has its own camera permission, which an in-app navigation would not pick up.
 */
const VIEWS = ["Front", "Side", "Back", "Forward bend"] as const;

export function HomePostureScan() {
  return (
    <section className="hps" aria-labelledby="hps-title" data-pna-home-posture="scan-v1">
      <div className="container-content">
        <div className="hps-card">
          <div className="hps-copy">
            <span className="hps-badge"><Box className="h-3.5 w-3.5" aria-hidden="true" /> <Ur en="Free · Uses your phone camera" ur="Free · Phone camera se" /></span>
            <h2 id="hps-title"><Ur en="3D Posture Scan" ur="3D Posture Scan" /> <span className="hps-sub"><Ur en="Four views. One 3D skeleton." ur="Chaar views. Aik 3D skeleton." /></span></h2>
            <p className="hps-lead"><Ur en="Stand in front of your phone and turn through four short captures. You see head position, shoulder and hip level and knee alignment on a 3D skeleton, each number with its margin of error." ur="Phone ke saamne khade ho kar chaar chhoti captures lein. Aap ko head position, shoulder aur hip level aur knee alignment 3D skeleton par nazar aati hai, har number ke saath ghalti ki hadd." /></p>
            <ul className="hps-views" aria-label="The four views">
              {VIEWS.map((v, i) => <li key={v} style={{ ["--i" as string]: i }}>{v}</li>)}
            </ul>
            <div className="hps-cta">
              <a href="/health-calculators/posture/scan" className="nx-btn nx-btn-primary">
                <Ur en="Start my posture scan" ur="Meri posture scan shuru karein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <span className="hps-priv"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> <Ur en="Nothing is uploaded or saved" ur="Kuch upload ya save nahi hota" /></span>
            </div>
            <p className="hps-fine"><Ur en="A learning screen, not a diagnosis." ur="Seekhne ke liye screen, diagnosis nahi." /></p>
          </div>
          <div className="hps-stage" aria-hidden="true">
            <i className="hps-floor" /><i className="hps-scan" />
            <svg viewBox="0 0 160 220" role="presentation" className="hps-fig">
              <g className="hps-body"><circle cx="80" cy="30" r="14" /><path d="M80 44v54M52 62q28-10 56 0M80 98l-18 48 4 56M80 98l18 48-4 56M52 62l-10 44M108 62l10 44" /></g>
              <g className="hps-joints"><circle cx="80" cy="30" r="3" /><circle cx="52" cy="62" r="3" /><circle cx="108" cy="62" r="3" /><circle cx="68" cy="98" r="3" /><circle cx="92" cy="98" r="3" /><circle cx="62" cy="146" r="3" /><circle cx="98" cy="146" r="3" /></g>
            </svg>
            <span className="hps-tag hps-t1">Head 4° ±3</span>
            <span className="hps-tag hps-t2">Shoulders level</span>
            <span className="hps-tag hps-t3">Knees aligned</span>
          </div>
        </div>
      </div>
    </section>
  );
}
