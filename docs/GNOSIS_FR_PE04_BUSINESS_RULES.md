# Gnosis FR-PE04 Rev 05: business rules and requirements

Phase 2B-5 audit, 15 December 2026. Documentation only; no implementation is
authorized by a proposed sequence or acceptance criterion in this document.

Evidence: [field mapping and workflow audit](GNOSIS_FR_PE04_FIELD_MAPPING.md),
[Phase 2 implementation notes](LABORATORY_REQUISITION_PHASE2.md), and
[Phase 1 design](LABORATORY_REQUISITION_PHASE1.md). Earlier phase notes describe
their state at the time; they are not current database verification. The current
item requisition route, draft validator, clinic scope/authorization helper and
prepared history-trigger SQL were also inspected. No database was queried.

## 1. Confirmed business rules

### Confirmed workflow versus current implementation

The client confirms four FiRxt blood test packages, but **no official Gnosis
document maps them to Gnosis profiles or test codes**. Package names, similar
labels and historical FiRxt codes must never be used to infer that mapping.
This is a business statement, not an assertion about current database records.

The intended appointment-detail workflow has Page 1, the existing FiRxt
patient health/lifestyle form, and Page 2, the Gnosis requisition. Clinic staff
complete both there, print them together as one document, and physically send
the document and specimen to Gnosis. FiRxt must not electronically transmit the
requisition. Later Gnosis/WellAI report handling is a separate integration scope.

Page 1 and its API already exist. Requisition creation/retrieval/editing APIs
exist, but currently only Your Reference and Urgent are editable. A complete
Page 2, finalization and combined printing are future work. A local SUBMITTED
state must not mean that Gnosis received or accepted a request.

| Rule | Existing behavior and boundary |
| --- | --- |
| Patient and appointment identity | ClinicVisit belongs to an Order; Order.userId identifies its patient and Order.partnerId its business. Resolve the item through that appointment's order. Do not accept replacement patient, clinic or order identity from editable JSON. |
| Clinic authority | requireClinic requires an authenticated PARTNER and a currently owned, active, APPROVED CLINIC. Current ownership is Partner.userId, not a staff membership system. Admin is not granted clinic requisition access. Business switching/approval changes must be rechecked; owner authentication does not verify a requesting doctor's credentials. The staff workflow must operate within existing permissions until a separate staffing decision is approved. |
| Appointment visibility versus eligibility | appointmentScope requires the clinic, IN_STORE_VISIT and a blood-test item with a package relationship. It does not require payment. A visible appointment, including a synthetic unpaid one, does not authorize requisition creation or editing. |
| Paid purchase eligibility | POST requires paymentStatus PAID; cancelled/refunded order or refunded payment returns 409, other unpaid states 422, and PAID payment with PENDING_PAYMENT order 409. PATCH requires PAID and excludes CANCELLED, REFUNDED and PENDING_PAYMENT orders. No new visit-status requirement is introduced. These checks consume existing trusted payment state; they do not perform settlement or permit manual payment changes. |
| One requisition per item | Unique orderItemId permits at most one requisition for one purchased blood-test OrderItem. Quantity and number of included tests do not multiply requisitions. There is no automatic creation for every item. |
| Historical purchase | Creation copies historical package name, tests, quantity, unit/total prices and preparation from the OrderItem. Invalid/missing/empty test snapshots or invalid purchase values block creation. No live catalogue replacement, test removal, guessed code or added test is allowed. Purchase prices remain purchase metadata, not Gnosis billing amounts. |
| Page 1 reuse | Reuse HealthForm, ClinicVisitHealthRecord and its partial-update API. Do not create another independently editable patient health record. A future immutable final snapshot is a record of what was approved, not a second live health source. |
| Explicit creation | POST accepts only an empty object, verifies approved template bytes, scopes the item and creates DRAFT at revision 1 with server-derived actors. An eligible existing draft returns unchanged; a submitted record cannot be recreated. GET never creates anything. |
| Draft editing | PATCH accepts expectedRevision and only clinical.yourReference / clinical.urgent. Reference allows string up to 100 characters without ASCII controls or null; urgent allows boolean or null. Unknown/protected fields are rejected. Omitted fields are preserved; null is unknown, not false. These are software bounds, not confirmed Gnosis acceptance rules. |
| Revision safety | Each successful nonempty PATCH increments once, including a same-value patch. The atomic predicate includes item, DRAFT and expected revision. Stale/zero-row/serialization conflicts return 409, without automatic edit retry. Expected-revision comparison is an application responsibility; the SQL guard checks the increment. Prisma manages updatedAt. |
| Retention and final state | The inspected SQL requires revision 1 on insertion, exactly one increment per update including future submission, consistent submission fields and an object snapshot. Submitted rows reject all updates. All requisition deletion, including draft deletion, is prohibited. Template identity and creation identity are immutable. No correction/reopening policy is authorized. |
| Future finalization | Both printed pages must use one consistent approved dataset, retained for later reproduction rather than rebuilt from mutable account/health/catalogue values. Exact capture, requiredness and correction rules remain decisions below. Model support does not establish a working finalization API. |
| Printing and handover | One action must eventually produce Page 1 then the official Page 2 for the same patient, appointment and item. Copy handling, overflow and signatures remain unresolved. Printing does not itself prove collection, dispatch, lab receipt or payment. |
| Laboratory boundaries | Lab Office Use fields remain Gnosis-controlled. Reserved barcode space remains untouched without an approved lab protocol. No invented practitioner credentials, signatures, clinic codes or stamps. |

## 2. Field ownership

This inventory covers all **67 mapping entries** in the field audit (A=7, B=4,
C=23, D=5, E=15, F=3, G=3, H=7). Grouped checkbox options inherit their row's
classification; their full option lists remain in that audit. This is not a
count of PDF widgets. Clinical History / Indication / Drug Therapy occupy one
physical text area but are distinct concepts.

Classification codes below correspond exactly to the requested categories:

- **Existing**: existing FiRxt data, reusable without duplication.
- **Clinic**: clinic input requiring explicit staff entry/confirmation.
- **Patient**: patient confirmation required.
- **Gnosis**: Gnosis-controlled, reserved for laboratory staff.
- **Static**: static template content, unchanged.
- **Pending**: cannot yet be implemented safely without a decision.

Multiple codes distinguish a reusable source from an unresolved rendering or
capture policy. Existing never means automatically print; Clinic never grants
permission to expand the current API allowlist. Unknown stays unknown, rather
than becoming No, zero, normal or negative.

| ID | FR-PE04 field/group | Classification | Reason and boundary |
| --- | --- | --- | --- |
| A1 | Patient's Name | Existing / Patient | Reuse order.user.name and verify identity; uppercase rendering must not overwrite source. |
| A2 | IC / Passport No. | Existing / Patient / Pending | NRIC exists but format is not identity verification; passport and correction policy absent. |
| A3 | Your Reference | Clinic | Existing allowed draft field; not automatically the order or accession number. |
| A4 | DoB | Patient / Pending | No authoritative DOB source; explicit verified capture needed, never NRIC inference. |
| A5 | Age | Patient / Pending | Units, reference date and calculation policy unknown; no age source. |
| A6 | Gender M/F | Existing / Patient / Pending | Existing health choices include Other and declined; binary mapping cannot be coerced. |
| A7 | Ethnic | Existing / Patient / Pending | Health race values exist; vocabulary and declined-answer rendering require agreement. |
| B1 | Doctor's Name | Clinic / Pending | Requesting practitioner must be verified; neither clinic name nor owner name proves this. |
| B2 | Doctor's Signature | Clinic / Pending | Authorized signing process unspecified; never generate a signature. |
| B3 | Clinic Code | Gnosis / Pending | Requires Gnosis-assigned, verified clinic identifier; not SSM registration. |
| B4 | Clinic's Stamp | Clinic / Pending | Physical/digital stamp approval needed; clinic logo is not a stamp. |
| C1 | URGENT | Clinic | Existing nullable flag; does not establish criteria, destination, delivery or SLA. |
| C2 | Result via Tel. / WhatsApp Text / Email | Pending | Recipient authority, consent and verified destination not established by stored contacts. |
| C3 | Collection Date | Existing / Clinic / Pending | sampleCollectedAt is a candidate only when actual collection is verified; booking date is not collection. |
| C4 | Collection Time | Existing / Clinic / Pending | Same verified instant; timezone, accuracy and correction rules unresolved. |
| C5 | am / pm | Existing / Pending | Derive display only from verified C4 under approved timezone; not separate invented data. |
| C6 | Fasting Yes/No | Clinic / Patient / Pending | Confirm actual fasting; preparation advice does not establish compliance. |
| C7 | Blood EDTA (Purple) | Clinic / Pending | Record actual collection; tick versus count semantics need Gnosis agreement. |
| C8 | Blood Plain (Yellow) | Clinic / Pending | Same collection/count boundary; no package-based selection. |
| C9 | Blood Fluoride (Grey) | Clinic / Pending | Actual tubes only; glucose entitlement does not prove collection. |
| C10 | Blood Citrate (Blue) | Clinic / Pending | Actual tubes only; quantity/selection contract unresolved. |
| C11 | Blood Other | Clinic / Pending | Actual type and any count need explicit entry and agreed validation. |
| C12 | Urine | Clinic / Pending | Actual specimen, not inferred from a purchased test. |
| C13 | Faeces | Clinic / Pending | Actual specimen; selection/count semantics unresolved. |
| C14 | Sputum | Clinic / Pending | Actual specimen; selection/count semantics unresolved. |
| C15 | Special Collection Kit | Clinic / Pending | Explicit verified kit identity, not a guessed kit. |
| C16 | Smear | Clinic / Pending | Actual origin/type and write-in requirements need agreement. |
| C17 | Swab(*) | Clinic / Pending | Actual origin/type; printed asterisk's operational meaning needs Gnosis confirmation. |
| C18 | Aspirate/Fluid | Clinic / Pending | Actual type/site; count and validation unresolved. |
| C19 | Other specimen | Clinic / Pending | Describe actual specimen, not package name. |
| C20 | Specimen Note / type and origin | Clinic / Pending | No dedicated validated source; do not silently reuse generic visit notes. |
| C21 | 2nd Copy: Clinic/Ward/Patient | Pending | Recipient permissions, cardinality, ward identity and distribution unresolved. |
| C22 | Bill to: Credit Account | Pending | Lab credit relationship is not established by marketplace payment. |
| C23 | Cash Clinic/Patient RM | Pending | Payer and laboratory charge not established by purchase price. |
| D1 | General Profiles | Existing / Pending | Historical purchase is authoritative entitlement; printed profiles need official mapping. |
| D2 | Commonly Used Profiles | Existing / Pending | All named profiles/variants require verified correspondence, not string matching. |
| D3 | Optional Tag-On | Existing / Pending | Printed choices do not authorize extras; entitlement and dependencies require confirmation. |
| D4 | Other Tag-On | Existing / Pending | No free addition to purchased tests; mapping and scope unresolved. |
| D5 | Other Single/Profile Test's Code & Name | Existing / Pending | Preserve historical labels; name-only acceptance and overflow unknown, codes unverified. |
| E1 | Cytology (Gynaecology) | Pending | Service applicability and entitlement mapping not established. |
| E2 | PAP Smear PAP | Existing / Pending | Purchase entitlement must be verified against Gnosis; no automatic checkbox. |
| E3 | Liquid PAP PALP | Existing / Pending | Same entitlement boundary; code correspondence is unverified. |
| E4 | Cervical Cancer A/B | Existing / Pending | Variant and combination mapping require confirmation. |
| E5 | Site | Clinic / Pending | Actual sampled site, with agreed single/multiple choices and other text. |
| E6 | Clinical | Clinic / Pending | Explicit clinician findings; healthConditions is not these structured findings. |
| E7 | Indication | Clinic / Patient / Pending | Clinical confirmation of applicability/combinations; no demographic inference. |
| E8 | L.M.P. | Patient / Clinic / Pending | Actual reported date with clinical confirmation; unknown/partial-date policy needed. |
| E9 | Last PAP | Patient / Clinic / Pending | Actual prior procedure date; never fabricate from appointment data. |
| E10 | Other | Clinic / Pending | Intended clinical scope of this write-in needs confirmation. |
| E11 | Histology | Pending | Service scope and purchased entitlement not established. |
| E12 | Cytology (Non-Gynae) | Pending | Scope/entitlement unresolved; smear or swab does not imply this service. |
| E13 | Special Stains | Pending | May change test scope/cost; cannot enable unrestricted ordering. |
| E14 | Specify Test Code | Existing / Pending | Historical code may exist but is not a verified Gnosis code. |
| E15 | Specimen Type & Site | Clinic / Pending | Actual collected specimen; current package sampleType is not evidence. |
| F1 | Clinical History | Existing / Patient / Clinic / Pending | Review existing healthConditions for relevance; no automatic diagnosis or refresh-copy. |
| F2 | Indication | Clinic / Pending | Explicit clinician input; not inferred from health text or purchased package. |
| F3 | Drug Therapy | Patient / Clinic / Pending | Verified therapy information absent; do not infer medications or duplicate health sources. |
| G1 | Lab Office Use: Date & Time | Gnosis | Laboratory receipt/processing data, not collection or print timestamp. |
| G2 | Lab Office Use: Remarks | Gnosis | Not clinic notes or clinical history. |
| G3 | Lab Office Use: Registered by | Gnosis | Laboratory operator, not FiRxt creator/editor. |
| H1 | FR-PE04 | Static / Existing | Preserve printed code and matching immutable server identity. |
| H2 | Rev 05 | Static / Existing | Preserve template revision; distinct from numeric requisition revision. |
| H3 | Effective: Jan 2025 | Static | Template date, not creation/print date. |
| H4 | RESERVED FOR BARCODE LABEL | Gnosis / Static | Keep reserved space and label unchanged; no generated accession/NRIC barcode. |
| H5 | White copy: Lab's copy | Static / Pending | Preserve wording; digital bundle copy procedure needs agreement. |
| H6 | Pink Copy: Client's copy | Static / Pending | Preserve wording; Client does not automatically mean patient. |
| H7 | Gnosis branding, contacts and form title | Static | Approved template content, not mutable selected-clinic branding. |

TemplateHash and actor/revision metadata are internal integrity properties, not
extra printed blanks. Practitioner registration number is a business-verification
question, not an invented PDF field. No proposed category creates a new schema.

## 3. Outstanding business decisions

There are **20 outstanding decisions** (BR01-BR20). Each has one current lead
status; co-owners must also agree where listed. These are requested decision
roles, not evidence that an organization has already accepted responsibility.
Allowed status vocabulary is CONFIRMED, PENDING CLIENT, PENDING GNOSIS,
PENDING CLINIC or PENDING TECHNICAL DECISION. None of these open items is CONFIRMED;
the confirmed decisions are recorded separately in section 1.

| ID | Topic | Question | Why it matters | Required decision owner | Status |
| --- | --- | --- | --- | --- | --- |
| BR01 | Four-package mapping | Supply approved package/test-to-Gnosis profiles, variants and code mapping; are name-only requests accepted? | No official mapping exists; prevents wrong requests. | Gnosis with FiRxt client/package owner | PENDING GNOSIS |
| BR02 | Purchased scope/add-ons | Which specific tests and add-ons are included, and what dependencies or extra authorization apply? | Printed optional boxes must not create unpurchased tests. | FiRxt client with Gnosis | PENDING CLIENT |
| BR03 | Specimens | Do boxes mean tick, count or both; what type/site/origin and swab/kit details are required? | Accurate actual specimen documentation and validation. | Gnosis with collecting clinic | PENDING GNOSIS |
| BR04 | Collection timing | Who records/confirms actual time, with which timezone, precision and correction procedure? | Appointment times cannot establish collection. | Clinic clinical lead with Gnosis | PENDING CLINIC |
| BR05 | Fasting | Which tests require fasting, how is actual state/duration confirmed, and how is unknown handled? | Preparation advice and actual fasting differ. | Gnosis with clinic clinical lead | PENDING GNOSIS |
| BR06 | DOB/age/passport | Who verifies/corrects identity, captures DOB/passport and defines age units/reference date or partial dates? | Avoid NRIC inference and fabricated demographics. | FiRxt client with clinic and Gnosis | PENDING CLIENT |
| BR07 | Gender/ethnicity | How are existing choices, Other, declined and unknown represented without coercion? | Printed choices do not match existing vocabulary. | Gnosis with client and clinic | PENDING GNOSIS |
| BR08 | Practitioner/signing | Who verifies doctor name/registration/authority, and are physical signatures/stamps mandatory or approved digital assets allowed? | Owner login is not clinician credential verification. | Clinic clinical lead with Gnosis | PENDING CLINIC |
| BR09 | Clinic code | Who issues and verifies each Gnosis clinic code and maintains its binding? | SSM/business IDs are not laboratory account codes. | Gnosis with clinic | PENDING GNOSIS |
| BR10 | Urgency/results | What qualifies as urgent, what response is promised, and which authorized destination/channel/consent applies? | A boolean cannot establish an SLA or result delivery. | Gnosis with clinic and client | PENDING GNOSIS |
| BR11 | Copies | Who receives second copies, may multiple recipients be selected, and how do white/pink labels apply to a digital two-page document? | Prevent incorrect disclosure and copy distribution. | Gnosis with clinic and client | PENDING GNOSIS |
| BR12 | Billing | Which credit/cash method and payer apply; which amount is the laboratory charge? | Retail purchase amount must not populate lab billing by assumption. | FiRxt client with Gnosis billing and clinic | PENDING CLIENT |
| BR13 | Clinical narrative | How are reviewed history, indication and drug therapy sourced, verified and kept distinct without duplicating the health record? | Free text is not verified diagnoses or medication data. | Clinic clinical lead with client and Gnosis | PENDING CLINIC |
| BR14 | Histology/cytology | Are these services in scope, and which purchased entitlements and conditional fields apply? | Prevent unintended service ordering. | FiRxt client with Gnosis and clinic | PENDING CLIENT |
| BR15 | Mandatory fields | Which fields/conditions are mandatory for acceptance; what bounds, unknowns and validation rules apply? | Visible blanks alone do not establish requiredness. | Gnosis with clinic | PENDING GNOSIS |
| BR16 | Corrections | What happens after final review/printing/submission when a fact is wrong or a request must be withdrawn? | Submitted updates/deletion are blocked; one item cannot silently receive a replacement. | FiRxt client with clinic and Gnosis | PENDING CLIENT |
| BR17 | Freeze and audit contract | How will one consistent two-page snapshot be captured, versioned and reproduced; is edit/print event history required beyond current actors/revision? | Current health is mutable and metadata is not a complete audit trail. | FiRxt technical owner with client and clinic | PENDING TECHNICAL DECISION |
| BR18 | Layout/overflow | What paper/layout and long-value policy is acceptable; how must all tests fit if exactly two pages cannot contain them? | No clipping, silent omission or unauthorized addendum. | Gnosis with client and technical owner | PENDING GNOSIS |
| BR19 | Clinic staff access | Will existing owner accounts operate this workflow, or is separately authorized staff access required? | Confirmed staff workflow must not weaken owner-only authorization. | FiRxt client with clinic | PENDING CLIENT |
| BR20 | Visit lifecycle | Should cancellation/collection stages affect finalization, and how should multiple eligible items be selected for printing? | Current mutations have payment/order gates but no new visit-stage gate; avoid inventing policy. | FiRxt client with clinic and Gnosis | PENDING CLIENT |

## 4. Safe implementation boundaries

After separate implementation authorization, technical work can reuse the
existing appointment and health form, expose existing scoped requisition GET/POST/
PATCH behavior, show historical purchase context read-only, and provide explicit
draft creation plus editing of only reference/urgent. It can display blockers,
revision conflicts and read-only state without suggesting that a draft is ready
for Gnosis. Offline mocked tests and synthetic layout prototypes can exercise
these established contracts without successful-payment fixtures.

The following remain blocked pending the applicable decisions:

- Package names, historical codes and string similarity cannot select Gnosis
  codes, profiles or add-ons. Even name-only output needs acceptance confirmation.
- Collection date/time, specimens or fasting cannot come from booking times,
  preparation instructions, current package metadata or default values.
- Purchase prices cannot become laboratory billing amounts or credit-account data.
- Gender/race choices cannot be coerced into Gnosis categories; DOB/age cannot be
  inferred from NRIC. Unknown and declined values remain distinct.
- Free-text health conditions cannot become verified diagnoses, indication or
  medication records. New capture must have an approved authoritative source.
- Clinic owner identity, SSM number and logo cannot become practitioner identity,
  registration, Gnosis clinic code, signature or stamp.
- No unpurchased tests or unrestricted special stains/tag-ons may be requested.
- Gnosis office-use fields and barcode space cannot be clinic-editable.
- Production-ready finalization/printing cannot precede requiredness, mapping,
  frozen-data, correction and layout decisions. A successful draft API call is
  not Gnosis acceptance, specimen collection or electronic transmission.

No schema change is proposed. Any later requirement that cannot fit the existing
retention/unique-item design must be separately reviewed rather than bypassed.

## 5. Proposed implementation sequence

| Order | Decision or technical phase | Dependencies and stopping boundary |
| --- | --- | --- |
| 1 | Obtain client, Gnosis and clinic decisions | Resolve BR01-BR16 and BR18-BR20 into an approved versioned mapping/requiredness contract. Separate service entitlement from specimen observations. |
| 2 | Limited draft UI and regression coverage | Can proceed separately after authorization using current APIs/allowlist and existing Page 1. No print/finalize action or implied completeness; preserve owner-only scope and payment gates. |
| 3 | Final dataset and audit design | Resolve BR17 using approved ownership, correction, access and requiredness decisions. Define explicit health review, snapshot timing and reprint provenance. |
| 4 | Approved capture and Page 2 completion | Only after relevant decisions: establish verified sources, extend strict request validation and UI, retain revision/authorization checks and historical entitlement. Do not implement unresolved fields. |
| 5 | Local immutable finalization | Blocked until required data and consistent two-page snapshot/correction contract are approved. Atomically freeze approved content with actors/time and one revision increment. Local status must not imply transmission. |
| 6 | Combined print/reprint | Blocked until finalization and approved layout/copy/overflow rules. Produce Page 1 plus pinned Gnosis Page 2 in one document; reprint from frozen data. Verify visual output with synthetic data. |
| 7 | Clinic acceptance and physical handover | Validate authorized staff workflow, signature/stamp/copies and actual specimen handoff. Do not claim laboratory receipt from a print action. |

WellAI/report integration is separately scoped and must not introduce electronic
requisition submission into these phases. This audit performs none of the above
implementation steps.

## 6. Acceptance criteria

These are test targets for later implementation, **not claims of executed tests**.
Decision-dependent criteria must use the approved contract, never guessed values.

| ID | Testable acceptance criterion |
| --- | --- |
| AC01 | Anonymous requests fail; customer/Admin/non-clinic roles cannot use clinic requisition controls. Foreign clinic/appointment/item combinations are denied without exposing patient data. Current approved ownership is rechecked after switching or revocation. |
| AC02 | An item from another appointment cannot be attached through URL or body manipulation. One eligible item has at most one requisition regardless of quantity; repeat creation preserves the existing draft. |
| AC03 | Unpaid, cancelled, refunded and inconsistent payment/order states cannot create/edit drafts. Viewing an unpaid appointment cannot change eligibility. No test bypass changes payment or fulfillment rules. |
| AC04 | Historical labels, ordering, prices and preparation survive catalogue edits unchanged. Missing/empty/malformed snapshots block creation with no partial test list or live fallback. |
| AC05 | Without approved mapping, no Gnosis code/profile/variant is guessed or selected. No clinic payload can add unpurchased tests; optional printed boxes confer no entitlement. |
| AC06 | Creation rejects a missing/changed template. Original PDF SHA-256 stays bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923. Template identity is server-controlled and immutable; future output preserves static branding/footer and reserved areas. |
| AC07 | Only approved editable fields are accepted at every nesting level. Client patient/item/actor/template/purchase overrides fail. Null, absent, empty and false follow the explicit field contract without inference. |
| AC08 | Draft starts at revision 1; one successful update increments once. Two edits at the same expected revision cannot both succeed. Conflicts require reload, do not overwrite newer data and preserve purchase content. |
| AC09 | Existing Page 1 edits use its original API; Page 2 does not introduce an independently editable health duplicate. Final review explicitly identifies the health values being frozen. |
| AC10 | Future finalization validates approved mandatory/conditional fields and atomically records the consistent two-page snapshot, local status, timestamp and session actor with exactly one revision increment. Failures leave no partial final state. |
| AC11 | Submitted data, item/template identity and snapshots cannot be edited or reopened. Neither draft nor submitted records can be deleted. Corrections follow an approved policy and preserve the original; until then, correction remains unavailable. |
| AC12 | One print action produces Page 1 then Page 2 for the same patient/appointment/item from the same frozen revision. Test long names, multilingual text and full purchased-test lists: no clipping, omission or silent resizing that makes fields unreadable. Overflow follows BR18; no unapproved extra pages. |
| AC13 | Changing account identity, health, clinic or catalogue after finalization does not alter the historical content of either reprinted page. Approved template version remains identifiable and available for reproduction. |
| AC14 | Laboratory-only blanks and barcode space remain unpopulated by FiRxt. Signatures, stamps, clinic codes and requesting clinician details appear only through approved verified processes; no fabricated assets. |
| AC15 | Creating, editing, finalizing and printing send no requisition to Gnosis or another external recipient. UI/status wording does not claim dispatch, lab acceptance or successful payment. Verify outbound behavior in eventual tests. |
| AC16 | Responses remain private/no-store with no unnecessary actor or health disclosure and no sensitive payload logging. Created/updated/finalized actors and revisions are attributable; any additional audit history follows BR17. Current actor metadata alone must not be described as a full change log. |
| AC17 | Approved copy/recipient/signing and specimen handover procedures can be completed by authorized clinic operators without bypassing existing access checks. Customer/clinic identity is verified under the agreed policy, not merely assumed from a login. |

### Audit checks and limitations

The approved PDF bytes were hashed in this audit and matched the pinned SHA-256.
The 67 ownership rows were checked against the field-mapping IDs, and the 20
decision-register entries were counted. Documentation whitespace was checked.
No new PDF rendering, application tests, TypeScript check, build, Prisma command
or database verification was performed. Existing test results in earlier notes
were not rerun and are not reported as Phase 2B-5 results.

Only `docs/GNOSIS_FR_PE04_BUSINESS_RULES.md` was created in this phase. Existing
working-tree changes were preserved. No application/test/schema/migration/PDF/
package/environment/dependency file was changed. No database connection/write,
credential access, commit, push or deployment occurred.
