# Body Lab: what is checked, what is not, and how to validate it

Body Lab turns one phone camera (or an uploaded video) into movement measurements and a list of **possible contributing factors**. It is a screening and learning aid. It is not a diagnosis and not a medical device.

## What the code checks automatically (CI)
`validate:body-lab`, `validate:body-lab-gait`, `validate:body-lab-movement`, `validate:body-lab-coach` run made-up skeletons with a known fault through the same maths the browser uses:
- gait: pelvic tilt, trunk sway, foot-lift difference, cadence
- squat: knee drift, hip shift, depth, shoulder tilt; single-leg stance: hold time, pelvic drop, sway
- range of motion: a knee bent to a known angle is read back within about 8 degrees
- coach: each special-test position and the oscillation rhythm; every "possible factor" names a real PNA lesson
- the PDF holds exactly the results the person ticked

This proves the **arithmetic**, not that a real person on a real phone gets the same number as a clinician.

## What is NOT validated yet (say so in every report)
- agreement with a goniometer, a motion-capture lab or a clinician on real people
- the screening thresholds (they are teaching values, not published cut-offs)
- the "possible factors" tables: they are written from PNA lessons and must be reviewed by licensed physiotherapists

## Protocol to validate (do before calling any number "accurate")
1. Recruit 20-30 adults, with and without a known gait or movement problem, with consent.
2. For each tool, record the phone clip and, at the same visit, a blinded clinician's measurement (goniometer for ROM, observational gait analysis, single-leg stance timer).
3. Compare: mean difference, 95% limits of agreement, and the share of clips where the camera flag matches the clinician flag.
4. Record failures: poor light, loose clothing, wrong camera height, partly hidden body.
5. Publish the margins the report prints (currently +/- 6 degrees for ROM, +/- 2.5 degrees for tilts) only after this data supports them; change them if it does not.
6. Have two clinicians review every "possible factors" entry and the lesson it links to.

## Safety wording that must stay
Every result page and PDF says: a phone camera sees movement only (not muscles, nerves, fascia or bones); a clinician must confirm any idea; see a doctor for pain that will not settle, numbness or weakness. Never add wording that claims a diagnosis.
