# Anatomy Lens: where the anatomy comes from

The Anatomy Lens draws 3D anatomy on a person's own photo. The anatomy is **BodyParts3D 4.0**, © The Database Center for Life Science (DBCLS), licensed under
**Creative Commons Attribution 4.0 (CC BY 4.0)**: free to use and adapt, including commercially, as long as the credit stays. It was taken from the npm package
`@somakine/bodyparts3d-musculoskeletal` (a glTF packaging of the same data, also CC BY 4.0).

Every page that shows it carries the credit line (see `CREDIT` in `src/app/anatomy-lens/AnatomyLens.tsx`) and the saved pictures carry it too.

## How the model files were made
```
npm pack @somakine/bodyparts3d-musculoskeletal        # then extract the .tgz into a new empty folder
python3 scripts/anatomy-lens/build-models.py <extracted>/package public/anatomy-lens/models
```
`build-models.py` copies the glTF files the parts of the body need and writes `regions.json`: for each part the files, every mesh (its name, kind and side) and the body points the photo is
lined up with (joint centres, fingertip, big toe, C7, L5 ... measured from the meshes themselves).

Not in the data, so drawn by the site along their usual course: the nerves and arteries (`src/components/anatomy-lens/schematic.ts`). They are labelled "(usual course)".

## Rules
- The names and explanations (`src/lib/anatomy-lens/descriptions.ts`) are provisional until a physiotherapist of the clinic has reviewed them.
- The photo never leaves the phone: no upload, no storage.
