import { defineSpecialTest as t } from "./msk-special-tests-types.ts";

export const spineSpecialTests = [
  t("Cervical Spine","Spurling Test","Assess whether cervical foraminal loading reproduces familiar arm symptoms consistent with nerve-root irritation.","Sitting upright; explain that the maneuver will stop if pain or neurological symptoms increase.",[
    "Stand behind the patient. Check comfortable cervical movement and ask which arm symptoms are familiar.",
    "Gently extend, side-bend and rotate the neck toward the symptomatic side as tolerated. Support the head.",
    "Apply only light axial pressure if appropriate; immediately release when concordant symptoms occur."
  ],"Reproduction of familiar radiating arm pain or paresthesia, not merely local neck discomfort.","May support cervical radiculopathy when combined with neurological findings and other tests.","Avoid axial compression after trauma or with instability, myelopathy, severe osteoporosis or concerning neurological signs."),
  t("Cervical Spine","Cervical Distraction Test","Examine whether unloading the cervical spine reduces radiating upper-limb symptoms.","Supine or sitting, with the neck in a comfortable neutral position.",[
    "Support the occiput with one hand and under the chin/mandible with the other, avoiding throat pressure.",
    "Apply gentle, gradual traction along the cervical axis without forceful movement.",
    "Ask whether the patient's familiar neck or arm symptoms change, then release slowly."
  ],"Reduction in familiar radiating arm symptoms during gentle traction.","Symptom relief can contribute to a cervical radiculopathy cluster but is not diagnostic by itself.","Do not perform when fracture, instability, cord signs or other traction contraindications are suspected."),
  t("Cervical Spine","Upper Limb Neurodynamic Test 1 (Median-Biased)","Assess upper-limb neural mechanosensitivity, often used when cervical radiculopathy or median nerve symptoms are considered.","Supine near the edge of the couch, shoulder supported and neck initially neutral.",[
    "Gently depress the shoulder girdle and abduct the shoulder as tolerated; externally rotate the arm and supinate the forearm.",
    "Extend the wrist and fingers, then slowly extend the elbow to the first meaningful symptom response.",
    "Compare sides and use gentle neck side-bending toward and away as structural differentiation."
  ],"Reproduction of relevant symptoms with side-to-side difference and symptom change during structural differentiation.","Suggests neural mechanosensitivity; an isolated positive test does not establish radiculopathy or a specific entrapment.","Use low force, especially in irritable neuropathy; stop with marked or persistent neurological symptoms."),
  t("Cervical Spine","Shoulder Abduction Relief Sign (Bakody Sign)","Check whether placing the symptomatic hand on the head changes cervical-origin arm pain.","Sitting, with the patient's affected arm relaxed.",[
    "Record the baseline location and intensity of the neck and arm symptoms.",
    "Ask the patient to lift the symptomatic arm and rest the hand or forearm on top of the head.",
    "Observe and ask whether the original arm pain or tingling eases or worsens."
  ],"Reduction of familiar radiating arm symptoms in the supported-abduction position.","Can be seen with some cervical radiculopathies; absence of relief does not exclude them."),
  t("Cervical Spine","Cervical Flexion-Rotation Test","Assess upper-cervical rotation restriction in selected patients with suspected cervicogenic headache.","Supine; the clinician supports the head and neck.",[
    "Ask about dizziness, vascular or neurological concerns, and tolerance for end-range positioning.",
    "Passively bring the cervical spine into comfortable full flexion to reduce lower-cervical motion.",
    "Gently rotate the head left and right without forcing the end range; compare range and symptom reproduction."
  ],"Clearly restricted or asymmetric upper-cervical rotation, sometimes with familiar headache.","May contribute to cervicogenic-headache assessment, interpreted with headache history and other examination findings.","Do not force end range; avoid with trauma, suspected instability or concerning neurological/vascular symptoms."),
  t("Cervical Spine","Hoffmann Sign","Screen for possible upper motor neuron involvement in a wider cervical neurological examination.","Sitting with the patient's hand relaxed and forearm supported.",[
    "Support the patient's middle finger at its proximal segment.",
    "Briefly flick the distal phalanx of that finger downward and let it rebound.",
    "Observe the thumb and index finger for an involuntary flexion response; compare sides."
  ],"Involuntary thumb flexion/adduction, sometimes with index-finger flexion.","An upper motor neuron sign that may warrant further evaluation in the right context; it does not diagnose myelopathy alone.","New gait change, hand clumsiness, progressive weakness or bilateral symptoms warrant prompt medical assessment."),
  t("Lumbar Spine & SI Joint","Straight Leg Raise (SLR / Lasègue)","Assess neural mechanosensitivity and possible lumbosacral nerve-root-related leg pain.","Supine with both knees initially straight and lumbar spine relaxed.",[
    "Support the patient's heel/ankle and lift the symptomatic leg with the knee straight.",
    "Slowly flex the hip and note the angle/location of familiar symptoms; do not force hamstring stretch.",
    "Lower slightly and gently change ankle dorsiflexion or neck position as a sensitizing maneuver if tolerated."
  ],"Familiar radiating leg pain, particularly below the knee, reproduced during the maneuver and modified by sensitization.","May support nerve-root irritation in context; hamstring tightness or back discomfort alone is not a positive radicular response.","Stop for severe pain or worsening neurological symptoms; this test cannot rule out serious pathology."),
  t("Lumbar Spine & SI Joint","Crossed Straight Leg Raise","Explore whether lifting the unaffected leg reproduces the familiar radicular pain in the symptomatic leg.","Supine, knees extended and hips neutral.",[
    "Identify which leg has the original radiating symptoms.",
    "Slowly lift the opposite, usually less symptomatic, leg with its knee straight.",
    "Ask which leg develops pain and whether it matches the original symptoms."
  ],"Raising the unaffected leg reproduces familiar radiating pain in the symptomatic leg.","More specific but less sensitive for disc-related nerve-root irritation than the usual SLR; not definitive alone."),
  t("Lumbar Spine & SI Joint","Slump Test","Assess neural mechanosensitivity in the spine and lower limb.","Sitting near the edge of the couch with the legs free.",[
    "Ask the patient to slump the thoracic/lumbar spine and flex the neck as tolerated; stabilize the trunk gently.",
    "Extend one knee and dorsiflex that ankle slowly while asking for the location of familiar symptoms.",
    "Release neck flexion or ankle dorsiflexion and check whether the reproduced symptoms ease; compare sides."
  ],"Relevant familiar symptoms that change with structural differentiation, not simple posterior-thigh stretching.","Supports neural mechanosensitivity when combined with symptom history, strength, sensation and reflex testing.","Avoid aggressive tensioning in highly irritable neural symptoms."),
  t("Lumbar Spine & SI Joint","Prone Knee Bend (Femoral Nerve Stretch)","Assess anterior-thigh neural mechanosensitivity or upper lumbar nerve-root irritation.","Prone with the pelvis supported and spine comfortable.",[
    "Gently stabilize the pelvis to reduce compensatory lumbar movement.",
    "Slowly flex the patient's knee, bringing the heel toward the buttock; if indicated, add mild hip extension.",
    "Ask whether familiar anterior-thigh pain or paresthesia is reproduced; compare sides."
  ],"Concordant anterior-thigh neurological-type symptoms rather than quadriceps stretch alone.","May inform assessment of upper lumbar roots/femoral nerve but is not a stand-alone diagnosis.","Avoid strong stretching after acute trauma or with severe hip/knee limitations."),
  t("Lumbar Spine & SI Joint","Prone Instability Test","Assess whether active trunk muscle engagement changes symptoms provoked by lumbar posterior-to-anterior pressure.","Prone with torso on the couch and legs hanging off its end, feet on floor.",[
    "Apply gentle posterior-to-anterior pressure over the symptomatic lumbar level with the legs relaxed; record symptoms.",
    "Ask the patient to lift the legs off the floor, engaging the trunk and hip muscles.",
    "Repeat comparable pressure at the same site and compare the pain response."
  ],"Pain with relaxed pressure that decreases during active muscle contraction.","May help characterize a movement-control presentation; it does not prove segmental instability.","Avoid with suspected fracture, malignancy, or other contraindications to spinal pressure."),
  t("Lumbar Spine & SI Joint","Lumbar Quadrant (Kemp) Test","Explore whether combined lumbar extension/rotation reproduces familiar back or leg symptoms.","Standing with the clinician nearby to guard balance.",[
    "Ask about baseline pain and standing tolerance; stand close enough to support the patient.",
    "Guide a small, comfortable combination of lumbar extension, side-bend and rotation.",
    "Record whether pain is local or radiates; return to neutral immediately."
  ],"Reproduction of familiar symptoms during combined loading.","Is nonspecific: it cannot confirm facet pain or lumbar stenosis on its own.","Do not force end range or use in patients with instability, fracture concerns or significant neurological symptoms."),
  t("Lumbar Spine & SI Joint","SIJ Distraction (Gapping) Test","One of several pain-provocation tests for possible sacroiliac-joint contribution.","Supine, hips and knees comfortably positioned.",[
    "Stand beside the patient and place crossed hands over the front of both anterior superior iliac spines (ASIS).",
    "Apply gentle, steady posterolateral pressure to gap the anterior pelvic ring.",
    "Ask if the maneuver reproduces the patient's recognizable deep posterior pelvic pain."
  ],"Reproduction of familiar posterior pelvic/SIJ-region pain.","Interpret as part of a multi-test SIJ provocation cluster, not in isolation.","Avoid with suspected pelvic fracture or recent major pelvic trauma."),
  t("Lumbar Spine & SI Joint","SIJ Thigh Thrust Test","Provoke familiar deep posterior pelvic pain with controlled force through the femur.","Supine with the tested hip flexed to about 90 degrees and knee relaxed.",[
    "Stand on the tested side; place one hand underneath the patient's sacrum to stabilize the pelvis.",
    "With the other hand guide the flexed knee, keeping the femur aligned.",
    "Apply gentle, progressively increased axial pressure through the femur toward the table; ask about familiar pain."
  ],"Reproduction of recognizable pain in the posterior SIJ region.","Part of an SIJ pain-provocation cluster; must consider lumbar and hip differentials.","Use controlled force; avoid acute fracture risk or painful hip pathology."),
  t("Lumbar Spine & SI Joint","SIJ Compression Test","Assess whether lateral pelvic compression reproduces familiar sacroiliac-region pain.","Side lying with hips/knees gently flexed and a pillow if needed.",[
    "Position the symptomatic side upward when tolerated.",
    "Place hands over the upper iliac crest.",
    "Apply a controlled vertical pressure toward the table, compressing the pelvic ring, and ask about deep posterior pain."
  ],"Reproduction of familiar SIJ-region pain rather than superficial pressure discomfort.","A component of an SIJ provocation cluster, not an independent confirmation.","Avoid in pelvic fracture or significant recent trauma."),
  t("Lumbar Spine & SI Joint","SIJ Sacral Thrust Test","Assess pain response to controlled anterior force on the sacrum.","Prone with a pillow under the abdomen if necessary.",[
    "Identify the middle of the sacrum and place the heel of one hand over it.",
    "Use the other hand for support and apply a gradual anteriorly directed pressure.",
    "Ask whether deep familiar posterior pelvic pain occurs; do not apply force over the lumbar spine."
  ],"Familiar deep posterior pelvic pain.","Consider together with other SIJ provocation results and lumbar/hip assessment.","Do not use with suspected pelvic or sacral fracture."),
  t("Lumbar Spine & SI Joint","Gaenslen Test","Provoke possible SIJ-region pain by applying opposing hip positions.","Supine near the edge of a stable treatment couch.",[
    "Bring one hip toward the chest while supporting that knee.",
    "Allow the opposite thigh to lower gently over the couch edge with the pelvis securely supported.",
    "Apply mild opposing hip pressure as tolerated and ask about familiar posterior pelvic pain; repeat sides."
  ],"Reproduction of familiar deep posterior pelvic pain.","Can contribute to an SIJ provocation cluster but may also load the hip or lumbar region.","Avoid with hip replacement precautions, marked hip stiffness, osteoporosis or severe pain.")
];
