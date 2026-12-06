import { ArrowRight, Box, ShieldCheck } from "lucide-react";
import { Ur } from "@/components/Ur";
import "./home-posture.css";
import { Home3DSwap } from "./Home3DSwap";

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
            <h2 id="hps-title"><Ur en="Full Posture Scan (3D)" ur="Full Posture Scan (3D)" /> <span className="hps-sub"><Ur en="Four views. One 3D skeleton." ur="Chaar views. Aik 3D skeleton." /></span></h2>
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
          <Home3DSwap kind="skeleton">
          <div className="hps-stage" aria-hidden="true">
            <div className="hps-hud"><span className="hps-live"><i /> LIVE 3D · 4 VIEWS</span><span className="hps-ang">Turntable</span></div>
            <i className="hps-aura" /><i className="hps-ring hps-ring-a" /><i className="hps-ring hps-ring-b" /><i className="hps-floor" />
            <div className="hps-3d">
              <div className="hps-turn">
                <svg viewBox="0 0 160 250" role="presentation" className="hps-fig hps-fig-back"><g className="hps-bones"><ellipse cx="80" cy="26" rx="12" ry="14" /><path d="M80 42v8M58 58q22-9 44 0M58 58l-4 40M102 58l4 40M54 98l-6 38M106 98l6 38M70 104h20l8 14q-18 10-36 0z" /></g></svg>
                <svg viewBox="0 0 160 250" role="presentation" className="hps-fig">
                  <g className="hps-bones">
                    <ellipse cx="80" cy="26" rx="12" ry="14" /><path d="M72 40h16M80 40v10" />
                    <path className="hps-spine" d="M80 50v62" />
                    <path d="M58 58q22-10 44 0" /><path d="M64 66q16 8 32 0M62 76q18 10 36 0M64 86q16 9 32 0" />
                    <path d="M58 58l-6 42 -2 40M102 58l6 42 2 40" />
                    <path d="M66 112q14 8 28 0l6 16q-20 10-40 0z" />
                    <path d="M68 128l-8 52 4 56M92 128l8 52-4 56" />
                  </g>
                  <g className="hps-joints">{[[80, 26], [58, 58], [102, 58], [52, 100], [108, 100], [68, 118], [92, 118], [60, 180], [100, 180], [64, 236], [96, 236]].map(([x, y]) => <circle key={x + "-" + y} cx={x} cy={y} r="3.2" />)}</g>
                  <g className="hps-vert">{[54, 62, 70, 78, 86, 94, 102, 110].map((y) => <circle key={y} cx="80" cy={y} r="1.8" />)}</g>
                </svg>
              </div>
            </div>
            <span className="hps-scan" />
            <span className="hps-tag hps-t1">Head 4° ±3</span>
            <span className="hps-tag hps-t2">Shoulders level</span>
            <span className="hps-tag hps-t3">Knees aligned</span>
            <ul className="hps-bars">
              {[["Head", 62], ["Shoulders", 88], ["Pelvis", 76], ["Knees", 94]].map(([k, v], i) => (
                <li key={k as string} style={{ ["--v" as string]: (v as number) / 100, ["--i" as string]: i }}><span>{k}</span><b><i /></b></li>
              ))}
            </ul>
            <ol className="hps-thumbs">
              {VIEWS.map((v, i) => <li key={v} style={{ ["--i" as string]: i }}><i />{v}</li>)}
            </ol>
          </div>
          </Home3DSwap>
        </div>
      </div>
    </section>
  );
}
