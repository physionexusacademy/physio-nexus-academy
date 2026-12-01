# Anatomy Lens: where the plates come from

The plates are the public-domain drawings of Gray's Anatomy (20th edition, 1918, mainly by Henry Vandyke Carter), as hosted on Wikimedia Commons (`File:Gray<number>.png`).
They are free to use with no licence fee and no share-alike condition, and every plate used is listed with its Commons file name, licence and author in `src/lib/anatomy-lens/credits.ts`
and on the page (Picture credits).

How the set was made (these scripts are kept for the record; they need network access to Wikimedia and use a generic User-Agent):
1. `fetch-captions.py` — asks the Commons API for the caption, licence and author of every `Gray<number>` file.
2. `download-plates.py` — downloads the chosen plates (the list `want` inside).
3. `build-plates.py` — converts exactly the plates used in `src/lib/anatomy-lens/regions.ts` to WebP in `public/anatomy-lens/`, and writes `credits.ts` and `condition-titles.ts`.

Rules: only plates whose Commons licence is "Public domain" are used (`validate:anatomy-lens` checks this), and plates that show the pelvic organs or genitals are never used (it checks a deny-list too).
The structure names listed under each picture and the explanations are provisional until a physiotherapist of the clinic has reviewed them.
