import { ArrowRight, Activity, FileDown, ShieldCheck } from "lucide-react";
import { Ur } from "@/components/Ur";
import "./home-bodylab.css";

/**
 * Homepage: Body Lab. A dark card that links to the phone-camera tools (gait, squat, range of motion, special-test coach, manual therapy practice).
 * Plain link (full page load) because the Body Lab pages carry their own camera permission.
 */
const TOOLS = [
  ["Gait check", "Chalne ka scan", "/body-lab/gait"],
  ["Movement screen", "Squat aur single-leg", "/body-lab/movement"],
  ["Range of motion", "Joint ki range", "/body-lab/rom"],
  ["Special-test coach", "Test ki practice", "/body-lab/tests"],
  ["Manual therapy practice", "Hath ki practice", "/body-lab/manual"],
] as const;

export function HomeBodyLab() {
  return (
    <section className="hbl" aria-labelledby="hbl-title" data-pna-home-bodylab="v1">
      <div className="container-content">
        <div className="hbl-card">
          <span className="hbl-badge"><Activity className="h-3.5 w-3.5" aria-hidden="true" /> <Ur en="New · Free · Phone camera" ur="Naya · Free · Phone camera" /></span>
          <h2 id="hbl-title"><Ur en="Body Lab" ur="Body Lab" /> <span className="hbl-sub"><Ur en="Your phone camera, a movement lab." ur="Aap ka phone camera, aik movement lab." /></span></h2>
          <p className="hbl-lead"><Ur en="Record a walk, a squat or a joint movement and see the numbers, with possible contributing factors to check and the test that would confirm them. Pick any tools you used and download a PDF of only those results." ur="Chalne, squat ya joint ki harkat record karein aur numbers dekhein, saath mein mumkin wajohat aur unhein confirm karne wala test. Jo tools use kiye unhi ka PDF download karein." /></p>
          <ul className="hbl-tools">
            {TOOLS.map(([en, ur, href]) => (
              <li key={href}><a href={href}><b><Ur en={en} ur={en} /></b><span><Ur en={ur} ur={ur} /></span></a></li>
            ))}
          </ul>
          <div className="hbl-cta">
            <a href="/body-lab" className="nx-btn nx-btn-primary"><Ur en="Open Body Lab" ur="Body Lab kholein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
            <span className="hbl-note"><FileDown className="h-4 w-4" aria-hidden="true" /> <Ur en="PDF of one, some or all results" ur="Aik, kuch ya sab results ka PDF" /></span>
            <span className="hbl-note"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> <Ur en="Video stays on your phone" ur="Video aap ke phone par rehti hai" /></span>
          </div>
          <p className="hbl-fine"><Ur en="A screening and learning aid, not a diagnosis. The camera sees movement only." ur="Screening aur seekhne ka zariya, diagnosis nahi. Camera sirf harkat dekhta hai." /></p>
        </div>
      </div>
    </section>
  );
}
