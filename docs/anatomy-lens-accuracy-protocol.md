# Anatomy Lens: accuracy study protocol (draft, 4 Dec 2026)

Purpose: to measure how far the anatomy drawn by the Anatomy Lens is from where a bony landmark really is, so a claim about accuracy rests on numbers. This is a draft for the research team and the ethics committee, not an approved protocol. Nothing in the tool is uploaded: the researcher downloads a CSV from the phone.

## What is measured
The distance between (a) where the tool puts a named landmark of the standard model (for example the wrist, the elbow, the knee, the ankle) and (b) where that landmark really is, shown by a skin marker the researcher places on the bony prominence by palpation. The error is recorded in pixels and in cm (with a real scale in the picture).

## Set-up
1. Participants: adults, written consent, a code instead of a name (P001, P002 ...). Plan the sample size from the pilot (a pilot of about 10 gives the spread); a reasonable first target is 30 participants.
2. Landmarks (palpated, marked with a small sticker before the photo): radial styloid, ulnar styloid, lateral epicondyle, medial epicondyle, acromion, ASIS, greater trochanter, lateral femoral condyle, lateral malleolus, medial malleolus, base of the 5th metatarsal. Use the same list for every participant.
3. A scale in the picture: a ruler or two stickers a known distance apart, in the same plane as the part (for example 10 cm), kept flat next to the landmark.
4. Photo conditions to vary on purpose and record: distance (1 m, 2 m), light (bright, dim), clothing (skin, tight, loose), position (standing, sitting, lying on the back, lying face down), phone (an older and a newer one).

## In the tool
1. Take or choose the photo and let the tool find the part ("Find my body for me", or the live camera and then take the picture).
2. Open "Accuracy check (for studies)". Type the participant code.
3. "Set the scale (2 taps)": tap the two ends of the ruler and type the length in cm. Without this the tool only gives a rough estimate from the standard model, and the CSV says so.
4. For each landmark: choose it in the list (a blue dot shows where the anatomy puts it) and tap the sticker on the photo. Repeat for all landmarks of that photo. "Undo the last" removes a wrong tap.
5. "Download CSV". One file per participant and photo; keep the files together.

## Analysis
- Primary outcome: the error in cm per landmark; report n, mean, median, SD, 95th percentile and maximum (the page shows them), and the share of landmarks within 1 cm and within 2 cm.
- By landmark, by body part, by condition (distance, light, clothing, position, phone). Bland-Altman style plots are not needed for a point error; use box plots.
- Reliability: have a second researcher tap the same photos (inter-rater) and repeat a set a week later (intra-rater).
- Pre-register the landmarks, the conditions and the analysis before the first participant.

## Limits to state
The standard model is one adult male: results do not carry to women or children. A palpated skin marker has its own error (about 0.5 cm). The tool measures where a landmark is, not where a muscle belly is: for muscles a second method is needed (ultrasound, for a few muscles such as the biceps or the quadriceps). The pose model may fail for some people or positions: count those pictures as failures, do not drop them.
