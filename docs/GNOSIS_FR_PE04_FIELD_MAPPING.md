# Gnosis FR-PE04 Rev 05: field mapping and data ownership audit

Audit date: 15 December 2026. Documentation only. No implementation approval is
implied by a proposed type or capture recommendation below.

## 1. Executive summary

FiRxt has usable patient identity, clinic identity, appointment health observations
and historical purchase snapshots. It does not yet have a complete Gnosis form
dataset. Only `data.clinical.yourReference` and `data.clinical.urgent` are currently
editable in a requisition. Both correspond to visible form controls, but neither
establishes a Gnosis accession number, result-delivery destination or service SLA.

The existing owner-only clinic authorization must not be mistaken for verification
that the logged-in person is a registered requesting doctor. One requisition is
linked to one purchased OrderItem, not to one test or each unit of quantity.

The mapping inventory below treats a named checkbox group as a field with listed
sub-options, not as separate database fields for every box. Its row count is a
count of mapping entries, not a claim about PDF AcroForm widgets. There are 67
mapping entries: A=7, B=4, C=23, D=5, E=15, F=3, G=3, H=7. The printed
Clinical History / Indication / Drug Therapy area is one physical text area,
mapped as three concepts to avoid falsely treating them as equivalent.

## 2. PDF identity and verification

- Source: `public/templates/gnosis/FR-PE04-Rev05.pdf`.
- Actual bytes hashed with PowerShell Get-FileHash SHA256; match confirmed:
  `bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923`.
- Visible footer: FR-PE04 Rev 05, Effective: Jan 2025.
- Visible title: TEST REQUISITION FORM (General), Gnosis Laboratories Malaysia.
- The one-page rendered image of this unchanged, previously rendered asset was
  visually inspected, including patient, specimen, test, cytology and footer areas.
  No new rendering/artifact file was created in this audit.
- Server constants and byte verification: `src/lib/laboratory-requisition-template.ts:5,12`.

## 3. Evidence index and mapping notation

All paths are repository-relative. References below are concrete code locations,
not evidence of database contents; no database was queried.

| Ref | Source inspected and actual behavior |
| --- | --- |
| U | `prisma/schema.prisma:111`: User.name String?, nric String? unique, phone String?, email String. No DOB, age or passport field. |
| V | `src/lib/validations.ts:3`: registration name trimmed minimum 2; NRIC 12 digits with optional hyphens then normalized; no DOB inference or identity verification. |
| P | `prisma/schema.prisma:294`: Partner.userId owner, name, businessRegistrationNumber, phone/email, addressLine1/2, city/state/postcode/country. No verified Gnosis code, doctor identity, signature or stamp fields. |
| O | `prisma/schema.prisma:416,481`: Order.userId/partnerId, visitAt DateTime?; OrderItem quantity/unitPrice/totalPrice Int and historical name/tests/preparation snapshots. |
| C | `prisma/schema.prisma:552`: ClinicVisit.orderId unique; sampleCollectedAt DateTime?, visitNumber, status, notes String?. Appointment creation does not establish collection. |
| H | `prisma/schema.prisma:575`; `src/lib/appointment-health.ts:3,13,26`: visit health JSON, strict schema/options, derived BMI. |
| UI | `src/components/clinic/health-form.tsx:7,29,38,43,49`: identity displayed from order.user; explicit null for unknown health input; only dirty health fields PATCHed; no DOB despite Age & Physique heading. |
| HA | `src/app/api/clinic/appointments/[id]/route.ts:7,17`: scoped GET and transactional partial health merge/upsert; `src/app/(partner)/partner-dashboard/appointments/[id]/page.tsx:1` renders HealthForm. |
| AUTH | `src/lib/catalogue-api.ts:16` requireClinic; `src/lib/active-partner.ts:9` current owned active business; `src/lib/clinic-appointments.ts:7,10,22` appointmentScope/select/privateJson. |
| R | `prisma/schema.prisma:508`: unique orderItemId, immutable template identity, DRAFT/SUBMITTED, JSON data/submittedSnapshot, revision and actor fields. |
| D | `src/lib/laboratory-requisition-draft-data.ts:6,10,17,29`: clinical allowlist, strict PATCH envelope and saved purchase validation. |
| API | `src/app/api/clinic/appointments/[id]/items/[orderItemId]/requisition/route.ts:23,60,73,98`: scoped GET/PATCH/POST; revision conditional update at 87; server purchase copy on creation. |
| S | `src/lib/laboratory-requisition-snapshot.ts:5,23`: strict historical test objects; `src/app/api/webhooks/stripe/route.ts:455`: writer copies labTestId/code/name/description/category/notes/sortOrder. No Gnosis-code verification. |
| T | `src/lib/laboratory-requisition-template.ts:5`: immutable server form code/revision/hash constants; POST verifies bytes. |
| TEST | Item route `route.test.ts` and `editing.test.ts`; snapshot/template tests; appointment `route.test.ts`; health unit tests. Inspected coverage, not executed in this audit. |

**Source codes:** User = Existing User data; Partner = Existing clinic/Partner data;
Visit = Existing appointment/ClinicVisit data; Health = Existing health record;
Purchase = Historical OrderItem snapshot; Draft = Existing requisition draft;
Manual = Manual clinic input (candidate, not currently persisted); Lab =
Gnosis/laboratory input; None = Not available; Unclear = no established owner/source.

**Ownership:** Customer, Clinic, FiRxt, Gnosis laboratory, or Shared (requires confirmation).

**Access codes:** RO = Read-only; CE = Clinic-editable; CP = Customer-provided;
LO = Laboratory-only; NS = Not supported; BC = Requires business clarification.
BC/NS means the current draft API rejects the field, even where a future type is suggested.

**Status codes:** E = Existing and reusable; M = Existing but requires mapping;
N = New clinic-entered draft field may be appropriate; L = Laboratory-only;
U = Unsupported / unresolved.

**Blank and timing:** `unknown` means retain absent/null in a draft and never
interpret blank as No, zero, normal or negative. Final requiredness is not
established by the PDF alone. `later` means explicit staff entry/confirmation at
the clinic, not automatic draft creation. No suggested field is enabled by this audit.

## 4. Complete field-by-field mapping

### A. Patient information

| ID / original PDF label | Source, property and type now -> possible target | Owner / access / status | Validation, blank/null, capture and unresolved issue |
| --- | --- | --- | --- |
| A1 Patient's Name (Block Letter) | User U/V: order.user.name String? -> display string | Customer / CP then RO / M | Registration min 2; historical null possible. Confirm identity later; no placeholder printed as name. Block-capital rendering must not overwrite source. Confirm length/overflow policy. Not copied on draft creation. |
| A2 IC / Passport No. | User U/V: nric String?; passport absent -> identifier string with verified kind | Customer / CP then RO / M | NRIC regex is formatting, not proof of identity. Never infer DOB. Passport pathway and corrections unresolved. Unknown draft allowed; final identifier requirements need confirmation. |
| A3 Your Reference | Draft D: clinical.yourReference optional string/null | Clinic / CE / E | Max 100, no ASCII controls; empty string/null allowed; later PATCH. Preserve characters. App bound is not official Gnosis limit. Not automatically orderNumber or lab reference. |
| A4 DoB: dd/mm/yyyy | None U/H -> date-only value if approved | Shared / BC / U | No actual source. Explicit verified input would be needed; real calendar date, not future; never NRIC-derived. Unknown now; final requirement/correction owner unresolved. Later. |
| A5 Age | None U/H -> age plus unit/reference date if approved | Shared / BC / U | No source; unit and calculation date (collection/request) unresolved, including infants. Do not infer from NRIC or appointment. Unknown; later after policy. |
| A6 Gender: M / F | Health H: data.gender optional string/null -> confirmed form choice | Shared / BC / M | Existing Female/Male/Other/Prefer not to say is not identical to binary printed boxes. No silent coercion; unknown and declined answers remain unknown. Page 1 then confirmed mapping. |
| A7 Ethnic | Health H: data.race optional string/null -> confirmed text | Shared / BC / M | Existing Malay/Chinese/Indian/Indigenous/Other/Prefer not to say. Confirm race-to-Ethnic vocabulary and handling declined values; do not invent detail. Page 1 then confirmed mapping; nullable. |

### B. Doctor and clinic information

| ID / original PDF label | Source and type now -> possible target | Owner / access / status | Validation, blank/null, capture and unresolved issue |
| --- | --- | --- | --- |
| B1 Doctor's Name | None P; Partner.name is business name, User.name is owner -> verified practitioner string | Clinic / BC / N | Verify requesting practitioner and authority. No owner-name substitution. Unknown draft; confirm before printing; credential requirements not established. |
| B2 Doctor's Signature | None P/R -> undetermined signature representation | Clinic / BC / U | Never generate/impersonate. Manual wet signature vs authorized digital process needs approval. Blank pending signing; later physical step may be required. |
| B3 Clinic Code | None P; businessRegistrationNumber is SSM business identifier -> verified Gnosis-assigned string | Shared / BC / U | Obtain from Gnosis and bind to clinic; leading zeros preserved. No fabricated code or SSM substitution. Unknown pending onboarding; later trusted configuration. |
| B4 Clinic's Stamp | None P; logoUrl is not a stamp -> undetermined | Clinic / BC / U | Confirm physical stamp vs approved digital asset and access rights. Never reuse logo as stamp automatically. Blank pending approved signing/stamping process. |

### C. Specimen note, collection and routing

| ID / original PDF label | Source and type now -> possible target | Owner / access / status | Validation, blank/null, capture and unresolved issue |
| --- | --- | --- | --- |
| C1 URGENT | Draft D: clinical.urgent optional boolean/null | Clinic / CE / E | True/false/null distinct; later explicit choice. Does not promise urgent processing or send results. Missing defaults to unknown, not false. |
| C2 Result via Tel. / WhatsApp Text / Email | Unclear; U/P contact fields are not chosen recipients -> channel and verified destination if approved | Shared / BC / U | Consent, recipient authority, contact ownership and urgency linkage unresolved. No automatic customer phone/email reuse. Blank pending decision; later. |
| C3 Collection Date: dd/mm/yyyy | Visit C: sampleCollectedAt DateTime? -> local date component | Clinic / BC / M | Candidate only if timestamp is actually populated and verified. Never use O.visitAt or createdAt. Confirm timezone/date correction. Unknown until actual collection. |
| C4 Time | Visit C: sampleCollectedAt DateTime? -> local time component | Clinic / BC / M | Same verified instant as C3; precision and timezone policy required. No default now/appointment time. Unknown until actual collection. |
| C5 am / pm | Visit C, derived display from verified collection instant -> AM/PM | FiRxt / BC / M | Rendering component, not independent clinical entry; handle noon/midnight consistently with C4. Blank if time unknown; later. |
| C6 Fasting: Yes / No | None H/C -> nullable boolean after approved capture | Clinic / BC / N | Ask/record actual state; preparation instructions are not evidence of fasting. Blank unknown, not No. Before collection; duration requirements unresolved. |
| C7 Blood: EDTA (Purple) | Manual; no stored field -> quantity/selection unresolved | Clinic / BC / N | PDF says tick or specify number; confirm boolean vs tube count and validation. No automatic package inference. Unknown until actual collection. |
| C8 Blood: Plain (Yellow) | Manual; no stored field -> quantity/selection unresolved | Clinic / BC / N | Same tick/count ambiguity as C7; validate actual collected tubes. Unknown; collection. |
| C9 Blood: Fluoride (Grey) | Manual; no stored field -> quantity/selection unresolved | Clinic / BC / N | Same C7; do not infer from glucose test. Unknown; collection. |
| C10 Blood: Citrate (Blue) | Manual; no stored field -> quantity/selection unresolved | Clinic / BC / N | Same C7; no automatic selection. Unknown; collection. |
| C11 Blood: Other (write-in) | Manual; no stored field -> selection/count plus text if approved | Clinic / BC / N | Actual tube/type required if selected; bound text after workflow agreement. Unknown; collection. |
| C12 Urine | Manual; no stored field -> selection/count unresolved | Clinic / BC / N | Record actual specimen; purchased urine test does not prove collection. Unknown; collection. |
| C13 Faeces | Manual; no stored field -> selection/count unresolved | Clinic / BC / N | Tick/count semantics per C7. Unknown; collection. |
| C14 Sputum | Manual; no stored field -> selection/count unresolved | Clinic / BC / N | Tick/count semantics per C7. Unknown; collection. |
| C15 Special Collection Kit: write-in | Manual; no stored field -> selection plus text if approved | Clinic / BC / N | Kit identity/type requirements need Gnosis confirmation; no guessed kit. Unknown; collection. |
| C16 Smear: write-in | Manual; no stored field -> selection plus type/origin text if approved | Clinic / BC / N | Confirm required site/type detail; text length unset. Unknown; collection. |
| C17 Swab(*): write-in | Manual; no stored field -> selection plus site/type text if approved | Clinic / BC / N | Asterisk appears on form; its operational meaning is not explained here. Confirm origin/instructions. Unknown; collection. |
| C18 Aspirate/ Fluid: write-in | Manual; no stored field -> selection plus type/site text if approved | Clinic / BC / N | Confirm site/type requirements and tick/count. Unknown; collection. |
| C19 Other: write-in (specimen) | Manual; no stored field -> selection plus descriptive text if approved | Clinic / BC / N | Must describe actual specimen, not package name. Unknown; collection. |
| C20 Specimen Note: Specify type and origin at blank line | Manual; no dedicated field -> text if approved | Clinic / BC / N | Do not repurpose generic ClinicVisit.notes without a contract. Clarify relation to individual specimen write-ins. Unknown; collection. |
| C21 2nd Copy: Clinic / Ward / Patient | Unclear -> permitted recipient set if approved | Shared / BC / U | Single/multiple selection, ward identity and consent unresolved. No default patient copy. Unknown; later before print. |
| C22 Bill to: Credit Account | Unclear -> billing arrangement identifier if approved | Shared / BC / U | Marketplace payment/provider fields do not establish lab credit arrangements. Unknown; onboarding/request preparation. |
| C23 Cash Clinic / Patient RM (amount) | Unclear; O.unitPrice/totalPrice are purchase amounts, not this amount -> money plus payer if approved | Shared / BC / U | Clarify payer choice, lab charge vs retail price, currency/rounding. Never fill from purchase price automatically. Blank; later billing decision. |

### D. Test requested

All D rows have the same critical boundary: source is Purchase O/S and its
server-created Draft purchase copy, not the live catalogue. Existing types are
packageName String?, includedTestsSnapshot Json? -> validated ordered objects
with name and optional labTestId/code/description/category/notes/sortOrder.
Nullable description/category/notes match the historical writer. No tests are
silently dropped; missing/empty/malformed arrays block creation. Optional code
is a historical FiRxt code, not verified Gnosis nomenclature.

| ID / original PDF label | Source/type and ownership | Access / status | Validation, blank/null, capture and unresolved issue |
| --- | --- | --- | --- |
| D1 General Profiles | Purchase O/S; Shared commercial/lab mapping, FiRxt preserves snapshot | RO purchase; BC printed selections / M | GE variants 3/A/B/F/MF/MM/72/75F/75M; GQY 3/5/8; GHY 3/8; Other write-in. No equivalence from package labels established. Snapshot captured at creation; printed boxes blank until verified mapping. |
| D2 Commonly Used Profiles | Purchase O/S; Shared, FiRxt preserves snapshot | RO purchase; BC printed selections / M | See complete option inventory below. Clinical equivalence and code variants need lab confirmation; do not tick by string similarity. Capture purchase at creation, approved rendering later. |
| D3 Optional Tag-On for GQY 3/5/8 & GHY 3/8 | Purchase O/S; Shared, FiRxt preserves snapshot | RO purchase; BC printed selections / M | UMAL, TSH, FT4, HBS, HIV; TPAB1, IRST, AFP, PSA, 125; ABSI, RFLD, RFSI, VDRF; for GQY5/8: FT3, HPYG, A1C, APOP, HCY; for GQY8: 153, 199, EBVA. Preserve printed tokens; dependencies/meaning unverified. No extras may be ordered by staff. Creation snapshot; later mapping. |
| D4 Other Tag-On | Purchase O/S; Shared, FiRxt preserves snapshot | RO purchase; BC printed text / M | No free addition to purchased list. Use only verified historical entitlement; code/name mapping unresolved. Blank unless applicable; creation then later approved rendering. |
| D5 Other Single / Profile Test's Code & Name | Purchase O/S; Shared, FiRxt preserves snapshot | RO purchase; BC printed text / M | Historical names can be retained verbatim. Confirm whether name-only requests accepted when lab code unknown, and overflow/addendum policy. Never invent codes; creation then later rendering. |

Commonly Used Profiles visible option inventory (D2; variants are printed
choices, not approved FiRxt mappings): Full Blood Count (FBC); FBC w Sepsis Index
(FBCS); FBC w CRP (FBCC); FB Picture w ESR (FBP); Anaemia (AE, variants A/B/C);
Thalassaemia (THL, variants A/B); General Chemistry (GBS); Lipids Profile (LIP);
Atherogenic Risk (ATR, A/B/C/D/E/F); Cardiac Markers A (CDMA); Diabetes Dia.
(DD, A/B/C); Diabetes Care Profile (DCP); Dyspepsia Studies (DYSP); Thyroid
Function (T, A/B/C); Amenorrhoea (AME); Antenatal Screen (AT, A/B/C/D/E/F/G);
Fertility Hor. Male (IFM, A/B/C/D/E/F/G); Female IFF (A/B/C/D);
Menstrual Cycle (MCS); Menopause (MEH, A/B/C); Rejuvena. AGECR - F/M (AR);
Liver Function Tests (LFT); Hep B Screen (HABC); Hep B Screen Ag&Ab (HBS);
Hep B Treatment (HBT); Hep Immuno Status (HIS); Renal Function Tests (RFT);
Renal Funct. Studies (RFS); Dialysis (DIM, 1/2/3/4); Dialysis Virology (VIRA);
Dengue (DEN, 1/2/3); Sexually Transmit (STD); STD PCR Tests (STP);
C & S Stool (CSTO); C & S Swab(*) (CSWA); C & S Urine (CURI);
Arthritis Studies (ART); Arthritis Screen (ARSC); Allergen Series (AE64);
Allergen 107 items (AE107); Food Allergy Non-IgE (AG90); Foreign Worker's
(WM, 1/3/F3); HPV Screen (HPVS); HPV Genotype (HPVG).
Do not operationalize this visual transcription as a test-code dictionary; even
apparently inconsistent names/numbers must be checked with Gnosis, not corrected
or interpreted by software. Printed abbreviations convey no clinical equivalence.

### E. Histology and cytology

No corresponding structured history fields or purchased-code mapping exists in
H/D. Potential clinical input is not permission to order tests outside the package.
All rows remain rejected by the current draft API. Unknown/blank is acceptable
for an uncompleted draft; applicability and final requirements need confirmation.

| ID / original PDF label | Source/type now -> possible future type | Owner / access / status | Validation and capture requirement |
| --- | --- | --- | --- |
| E1 Cytology (Gynaecology) | Purchase for entitlement; Manual for applicability -> unresolved | Shared / BC / U | Confirm whether these services are supported at all; no package inference. Later, only if purchased/authorized. |
| E2 PAP Smear PAP | Purchase O/S -> verified test selection | Shared / BC / M | Preserve purchase, require approved code mapping; no added tests. Creation entitlement then later rendering. |
| E3 Liquid PAP PALP | Purchase O/S -> verified test selection | Shared / BC / M | Same boundary as E2; blank if not applicable/unknown. |
| E4 Cervical Cancer A (CXC) / Cervical Cancer B (CXCC) | Purchase O/S -> verified choice(s) | Shared / BC / M | A/B equivalence and combinations unverified. Do not select from diagnosis. Creation then later mapping. |
| E5 Site | Manual, absent H/C structured source -> confirmed selection plus other text | Clinic / BC / N | Cervix, Endocervix, Vault, Post Fornix, Lat. Vag. Wall, Others. Actual site required; single/multiple semantics unresolved. At sampling, if applicable. |
| E6 Clinical | Manual; H.healthConditions is not these findings -> confirmed selection | Clinic / BC / N | Normal, Erosion, Discharge, Cervicitis, Polyp, Malignant, Cautery. Do not infer findings from free text. Clinician confirmation later. |
| E7 Indication | Manual, absent structured source -> confirmed set | Clinic / BC / N | Routine, Pregnant, Postnatal, Post-irradiation, Menopausal, I.U.C.D. present, H.R.T. No diagnosis inference; combination rules need approval. Later clinical review. |
| E8 L.M.P.: dd/mm/yyyy | None H/U -> date-only if approved | Shared / BC / N | Patient-provided, clinician-confirmed real date; unknown is not pregnancy inference. Applicability and partial-date policy unresolved. Later. |
| E9 Last PAP: dd/mm/yyyy | None H/U -> date-only if approved | Shared / BC / N | Actual reported prior procedure date; no fabricated date. Partial-date and provenance policy required. Later. |
| E10 Other: | Manual, no dedicated source -> text if approved | Clinic / BC / N | Clinical scope of this line needs clarification; no generic notes dumping. Later. |
| E11 Histology | Purchase O/S and Manual applicability -> unresolved | Shared / BC / U | Confirm authorized service and specimen handling; cannot create extra order. Later after entitlement mapping. |
| E12 Cytology (Non-Gynae) | Purchase O/S and Manual applicability -> unresolved | Shared / BC / U | Same E11 boundary; not inferred from smear/swab. Later. |
| E13 Special Stains | Purchase O/S; no verified mapping -> unresolved | Shared / BC / U | Could alter test scope/cost; never unrestricted free-text ordering. Need authorized entitlement and codes. Later. |
| E14 Specify Test Code: | Purchase O/S.code historical only -> verified Gnosis code if established | Shared / BC / M | No translation/invention; lab mapping required. Creation snapshot then later rendering. |
| E15 Specimen Type & Site: | Manual; no structured source -> text or structured values after approval | Clinic / BC / N | Actual specimen detail; don't substitute current package.sampleType or generic notes. At collection. |

### F. Clinical history (one shared printed text area)

| ID / original PDF label | Source/type now -> possible mapping | Owner / access / status | Validation, blank/null, capture and unresolved issue |
| --- | --- | --- | --- |
| F1 Clinical History | Health H.data.healthConditions optional string/null, trimmed max 5000 -> reviewed excerpt | Shared / BC / M | Reuse Page 1 source, not independent health model. Blank is unknown. Confirm what is relevant, print length and clinician approval; never silently copy on refresh. Page 1 then reviewed Page 2 view. |
| F2 Indication | None structured; H free text not a confirmed indication -> manual text if approved | Clinic / BC / N | Must be explicitly provided by clinician; no inference from package, symptoms or demographics. Null until supplied; later review; length/requiredness unresolved. |
| F3 Drug Therapy | None structured; H free text not a medication list -> manual text if approved | Shared / BC / N | No inferred medication, dose or allergy history. Agree source/verification and storage responsibility to avoid duplicate health records. Unknown until supplied; later. |

### G. Laboratory office use

| ID / original PDF label | Source/type now -> future type | Owner / access / status | Validation, blank/null and capture |
| --- | --- | --- | --- |
| G1 Date & Time | Lab; absent -> lab-defined timestamp | Gnosis laboratory / LO / L | Not collection/submission/print time. Leave blank in clinic output; laboratory fills after receipt. |
| G2 Remarks | Lab; absent -> lab-defined text | Gnosis laboratory / LO / L | Not ClinicVisit.notes or clinical history. Leave blank; lab later. |
| G3 Registered by | Lab; absent -> lab-defined operator identity | Gnosis laboratory / LO / L | Not createdById/updatedById or clinic owner. Leave blank; lab later. |

### H. Form-level identity and static areas

| ID / original PDF label | Source/type now -> mapping | Owner / access / status | Validation, blank/null and capture |
| --- | --- | --- | --- |
| H1 FR-PE04 | Draft R.formCode String / T constant | FiRxt / RO / E | Exact approved code required at creation, never browser-supplied; nonblank immutable. |
| H2 Rev 05 | Draft R.formRevision String / T constant | FiRxt / RO / E | Exact approved revision at creation; not requisition numeric revision. Immutable/nonblank. |
| H3 Effective: Jan 2025 | Approved PDF static text; no model field | Gnosis laboratory / RO / E | Preserve pinned template footer; never replace with creation date. No editable value. |
| H4 RESERVED FOR BARCODE LABEL | Lab (operational label assignment still requires confirmation) -> no FiRxt type | Gnosis laboratory / LO / L | Leave reserved area untouched. Do not encode NRIC/orderId or invent accession. Confirm physical label placement with Gnosis. |
| H5 White copy: Lab's copy | Approved PDF static copy designation | Gnosis laboratory / RO / E | Preserve; confirm how original multi-copy stationery applies to two-page digital printing. Not a customer recipient selector. |
| H6 Pink Copy: Client's copy | Approved PDF static copy designation | Gnosis laboratory / RO / E | Meaning of Client/copy handling needs confirmation; don't assume patient. Preserve footer. |
| H7 Gnosis Laboratories Malaysia / branch contacts / TEST REQUISITION FORM (General) | Approved PDF static branding/title/contact text | Gnosis laboratory / RO / E | Preserve template; not selected clinic contact details or data to edit. Template version governance controls changes. |

Template SHA-256 is a server integrity property (R.templateHash), not a printed
blank on the form. It is pinned at draft creation and immutable. Requisition id,
revision, timestamps and actor IDs are internal metadata, not PDF field defaults.

## 5. Data ownership matrix

| Data class | Authoritative owner/source | Who can provide or change it | Snapshot/print boundary |
| --- | --- | --- | --- |
| Patient identity | Customer account; clinic verifies patient in person | Existing account workflow; corrections policy unresolved | Trusted read-only display; future confirmed snapshot, no browser IDs |
| Health/lifestyle | Patient-provided, clinic-recorded visit observations | Existing health form/API | Keep one health record; choose explicit final capture point |
| Clinic identity | Owned approved Partner record | Existing business-management permissions | Not proof of doctor identity, stamp or Gnosis code |
| Practitioner authorization | Not yet modeled/verified | Requires approved clinician verification process | Must not use owner name/signature by assumption |
| Purchased package/tests/prices | Historical OrderItem, FiRxt-controlled | No clinic editing | Existing creation-time purchase copy preserved; no live catalogue fallback |
| Your Reference / Urgent | Clinic request | Existing strict requisition PATCH | Versioned draft data; no transmission side effect |
| Specimen facts | Collecting clinic, based on actual collection | Proposed verified staff input | Not fabricated at booking; record provenance/time |
| Laboratory records/codes | Gnosis | Gnosis or verified controlled mapping | No clinic editing of lab-office data |
| Template identity | Gnosis document approved for FiRxt use | Server-controlled, reviewed version change | Existing identity immutable; PDF unchanged |

## 6. Existing reusable FiRxt fields

- U.name/nric: nullable account fields. Registration validates format but cannot
  guarantee identity or historic completeness. Do not print UI placeholders.
- P.name/contact/address: clinic information exists, but there is no dedicated
  address panel on this PDF and none is a doctor credential or lab account code.
- C.sampleCollectedAt: nullable candidate for real collection timing; this audit
  does not establish that any record has a value or a validated capture workflow.
- H: weight/height positive finite <=1000; systolic/diastolic positive integer
  <=500; healthConditions trimmed <=5000; listed demographic/lifestyle choices;
  all optional/nullable. These are current software bounds, not clinical validity
  claims. BMI is derived as kg/(cm/100)^2, rounded to two decimal places.
- Page 1 retains weight, height, BMI, blood pressure, smoking, alcohol, marital,
  working and race information. The Gnosis page has no matching blanks for most
  of these: don't force them into unrelated fields or drop Page 1 from the bundle.
- Purchase snapshots and Draft.purchase preserve historical tests/prices and
  preparation. Preparation is advice, not proof of fasting or collection.
- D.yourReference/urgent are directly reusable. Their nulls remain unknown.

## 7. Fields requiring new draft properties

Candidate future data includes explicit specimen observations, a confirmed
collection representation, result-routing preferences, practitioner request
details and clinically confirmed indication. These are NOT approved properties
yet. Confirm ownership, requiredness, types and clinical/billing implications
first. Avoid duplicate fields for information already authoritative on User,
Partner or ClinicVisitHealthRecord. New JSON properties would also require
versioned strict validation and compatibility tests; current D rejects them.

No new model/schema is recommended by this audit. Decide whether facts belong in
existing appointment/health sources or request-specific JSON before any change.

## 8. Laboratory-only, unsupported and unresolved fields

G1-G3 are explicitly Lab Office Use. H4 is reserved label space and must not be
populated by FiRxt absent a confirmed laboratory protocol. Gnosis test codes need
a verified mapping even where stored strings happen to look identical.

DOB/passport/age, practitioner verification, signature/stamp, Gnosis clinic code,
billing relationship and histology/cytology applicability are not established.
Business registration is not a practitioner registration. ClinicVisit.notes is
not a validated collection note, and order addressSnapshot is not automatically
the patient demographic source for the form.

## 9. Validation and integrity recommendations

1. Retain strict field allowlists; no patient/actor/item IDs or template/purchase
   changes in client-editable payloads. Reuse existing clinic/visit/item scope.
2. Distinguish absent, null, empty and false. Official final requiredness must be
   agreed; the presence of a blank on the PDF does not establish mandatory input.
3. Use date-only types for DOB/LMP/prior-PAP; an actual timestamp for collection.
   Agree timezone, partial dates, age units and reference date before implementing.
4. Preserve original historical test names/order; don't infer equivalence, add
   tags, deduplicate labels or fabricate codes. Missing snapshots remain blockers.
5. Define text limits for data quality and separately test print overflow. Current
   100-character reference / 5000-character health limits do not guarantee fit.
6. Validate true specimen quantities and choices only after tick/count semantics
   are agreed. No automatic Yes/No from preparation instructions or package name.
7. Keep private/no-store, actor exclusion, revision compare-and-update and current
   approval checks. Existing API: DRAFT only, expectedRevision required, increment
   once, 409 on conflict; submitted records read-only. No GET creation.
8. Future finalization must freeze the exact approved patient/health/request data
   used for BOTH pages. Existing submittedSnapshot model support does not mean
   submission or two-page printing has been implemented. Never change a submitted
   form by reading mutable current health data on reprint.
9. Keep lab-office fields out of editable JSON/UI. Do not log health/NRIC payloads.

## 10. Recommended capture sequence across the two pages

1. Registration supplies account identity, not derived DOB or practitioner data.
2. Package/clinic/slot selection and payment establish purchase context. Preserve
   historical OrderItem labels; appointments alone do not prove paid eligibility.
3. At clinic arrival verify patient identity and requesting clinician authority.
4. Record actual specimen timing/details when collection occurs. Do not set them
   automatically at appointment or requisition creation.
5. Page 1: use existing HealthForm and partial-update health API for observations.
6. Explicit draft creation captures protected purchase/template identity. It does
   not capture or overwrite patient health information.
7. Page 2: enter approved request fields and review trusted identity/purchase data.
   Only reference/urgent are currently editable. Review any future health reuse
   explicitly rather than refresh silently overwriting clinician edits.
8. Future final review freezes one consistent two-page dataset. One print action
   should later produce the patient history page plus official requisition page.
9. Clinic signs/stamps/labels as agreed and physically sends specimen + documents.
10. Gnosis analyses and sends reports to WellAI; WellAI returns predictions and
    recommendations through the agreed clinic process. These external report
    stages do not imply electronic requisition transmission by FiRxt.

## 11. Business questions requiring confirmation

- Which fields are mandatory for Gnosis acceptance, and which may be blank?
- Who verifies patient corrections/passports, and how are DOB/age obtained and
  represented without NRIC inference? What is the approved non-M/F policy?
- How should race/ethnicity and declined answers appear on the form?
- What exact clinic reference is expected, and is 100 characters acceptable?
- What does urgent request operationally, and who receives results through which
  channel with what consent? No current API implements result delivery.
- What verifies practitioner identity/registration and authority to sign? Are
  physical signatures/stamps required? Who supplies verified Gnosis clinic codes?
- Do specimen boxes mean selection, count, or both? Which types/sites/origins,
  swab asterisk instructions, fasting details and collection-time rules apply?
- Who may receive the second copy, and how should white/pink copy labels work
  when printing a two-page bundle rather than multipart stationery?
- Are lab credit/cash amounts independent of retail purchase prices? Who pays?
- Provide an approved package/test-to-form mapping, including profiles/variants,
  tag-on dependencies, name-only requests and overflow handling. No clinical
  equivalence or Gnosis code mapping is established by this audit.
- Are histology/cytology requests in scope for these purchased packages at all?
- How should reviewed health history, indication and medication data be sourced
  without duplicating the health record? What needs explicit clinician confirmation?
- When are both pages frozen, how are corrections handled, and how do retained
  submitted forms remain reproducible with immutable historical information?

## 12. Recommended implementation order and audit boundary

1. Obtain the answers above and approve a versioned mapping/requiredness contract.
2. Establish verified identity/practitioner/clinic-code sources and specimen facts.
3. Extend request-specific draft validation only for approved fields; retain
   revision safety and regression coverage. Do not broaden the current allowlist
   from this document alone.
4. Implement clinic Page 2 and explicit Page 1 reuse/review after mapping approval.
5. Implement immutable finalization and correction policy, then combined two-page
   printing/reprinting with layout and overflow tests. Local SUBMITTED must never
   claim electronic Gnosis delivery.
6. Keep WellAI/report integrations separately scoped; manual specimen/form
   handoff remains the agreed requisition process.

Audit checks: PDF hash verified; complete rendered page visually inspected;
source/model/API/test definitions reviewed. No tests rerun, no application build,
no database connectivity or live data inspection. Only this new documentation
file was created; application/tests/schema/migrations/PDF/environment files,
dependencies, package/pricing/payment logic were not changed. No commit, push or
deployment occurred.
