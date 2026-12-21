# Phase 9C source completeness and per-entry audit

17 December 2026. Official source: one 612 x 792 point page, FR-PE04 Rev 05,
Effective Jan 2025. All 225 entries are accounted for: 119 actual square boxes,
73 printed circle options and 33 grouped text/blank regions. Two additional
squares are instruction examples. The 141 extracted nonblank source lines,
logo, branch contacts, instructions, copy footer, document reference and combined
practitioner/signature/stamp area are accounted for in the Phase 9B inventory.

Re-extraction from the pinned PDF reproduced the full inventory and source PNG
byte-for-byte. The complete source page was visually reviewed again. No missing
or duplicated source controls or incorrect transcribed labels were identified.
Unique IDs, bounds and accepted/rejected values are tested for every entry;
actual browser interaction and accessible-name checks cover all 225 controls.
This is source accounting, not approval of clinical meanings or codes.

## Exact differences and unresolved interpretations

Coordinates below use PDF points, top-left origin, on source page 1.

| Location | Difference / disposition |
| --- | --- |
| Patient name, (27,126,353,30) | Printed character cells are one grouped editor/overlay, not per-cell letter placement. BR06/18 must approve final conventions. |
| Practitioner area, (390,134 onward) | Combined name/signature/stamp space is synthetic notation, not signature capture or verification. BR08/09/19 pending. |
| Barcode region, (465,56,103,14) | Text notation only; no barcode issuance. No entitlement inferred. |
| General/common profiles, y 318-604 | Responsive editor reads left profile/tag-on column before common-profile columns. Print preserves original geometry. Circle choices are independent checkboxes; no invented exclusivity. |
| Other tag-on/test rows, y 480-604 | Ruled blanks are grouped multiline text regions. No inferred structured test mappings. |
| Specimen instructions, y 211; test instructions, y 290 | Two example squares and instruction circle remain static; not extra editable controls. |
| Lab Office Use, bottom right, y 716-773 | Synthetic-only writable notation. No clinic permission or lab workflow implied. |
| Footer, y 777 onward | Literal 'While copy' is preserved; no presumed correction to 'White'. No consent/declaration paragraph exists. |
| Entire HTML editor | Three-column desktop / one-column mobile, not a facsimile input grid. Full source facsimile and print use original geometry. |

Dates and numbers use labelled text inputs with technical validation. There are
no native radio groups or dropdowns: those tests are not applicable, rather than
claimed passing. All fields remain optional; conditional clinical rules, age/DOB
consistency, mutually exclusive selections and entitlement are deliberately not
invented. Printed tag-on restrictions are shown as source text, pending policy.

Keyboard Tab, visible labels, fieldsets/legends, accessible names and date-error
associations are browser tested. This is not a full WCAG or screen-reader audit.

## All-entry results

For every row, PASS means source inventory re-extraction, bounds/unique ID,
format test and browser edit coverage; it does not establish clinical validity.

| ID | Source label | Source rectangle (x,y,w,h) | Result |
| --- | --- | --- | --- |
| `barcode` | RESERVED FOR BARCODE LABEL | 465, 56, 103, 14 | PASS (source/edit/format) |
| `patientName` | Patient’s Name (Block Letter): | 27, 126, 353, 30 | PASS (source/edit/format) |
| `identity` | IC / Passport No.: | 126, 160, 252, 11 | PASS (source/edit/format) |
| `reference` | Your Reference: | 126, 176, 252, 11 | PASS (source/edit/format) |
| `dob` | DoB: | 51, 192, 110, 11 | PASS (source/edit/format) |
| `age` | Age: | 188, 192, 36, 11 | PASS (source/edit/format) |
| `gender_M` | Gender: M | 264.37, 191.0, 8.15, 12.31 | PASS (source/edit/format) |
| `gender_F` | Gender: F | 282.13, 191.0, 6.51, 12.31 | PASS (source/edit/format) |
| `ethnic` | Ethnic: | 332, 192, 48, 11 | PASS (source/edit/format) |
| `clinicCode` | Clinic Code: | 433, 115, 71, 13 | PASS (source/edit/format) |
| `doctorNotation` | Doctor’s Name, Signature & Clinic’s Code & Stamp | 389, 134, 201, 66 | PASS (source/edit/format) |
| `box002` | URGENT | 387.43, 209.31, 9, 9 | PASS (source/edit/format) |
| `period_am` | am / pm am | 232.33, 226.88, 12.23, 12.31 | PASS (source/edit/format) |
| `period_pm` | am / pm pm | 248.77, 226.88, 12.25, 12.31 | PASS (source/edit/format) |
| `fasting_Yes` | Fasting: Yes / No Yes | 307.78, 226.88, 14.69, 12.31 | PASS (source/edit/format) |
| `fasting_No` | Fasting: Yes / No No | 328.71, 226.88, 11.39, 12.31 | PASS (source/edit/format) |
| `urgentContact` | Result via Tel. / WhatsApp Text / Email: | 389, 229, 201, 10 | PASS (source/edit/format) |
| `collectionDate` | Collection Date: | 80, 230, 87, 10 | PASS (source/edit/format) |
| `collectionTime` | Time: | 190, 230, 40, 10 | PASS (source/edit/format) |
| `box003` | EDTA (Purple) | 49.92, 244.29, 9, 9 | PASS (source/edit/format) |
| `box004` | Plain (Yellow) | 117.26, 244.29, 9, 9 | PASS (source/edit/format) |
| `box005` | Fluoride (Grey) | 181.58, 244.29, 9, 9 | PASS (source/edit/format) |
| `box006` | Citrate (Blue) | 248.57, 244.29, 9, 9 | PASS (source/edit/format) |
| `box007` | Other: | 311.21, 244.29, 9, 9 | PASS (source/edit/format) |
| `bloodOther` | Blood: Other: | 348, 246, 81, 9 | PASS (source/edit/format) |
| `box008` | Urine | 27.0, 258.0, 9, 9 | PASS (source/edit/format) |
| `box009` | Faeces | 61.8, 258.0, 9, 9 | PASS (source/edit/format) |
| `box010` | Sputum | 103.22, 258.0, 9, 9 | PASS (source/edit/format) |
| `box011` | Special Collection Kit: | 145.94, 258.0, 9, 9 | PASS (source/edit/format) |
| `box012` | Smear: | 310.37, 258.0, 9, 9 | PASS (source/edit/format) |
| `kitType` | Special Collection Kit: | 232, 260, 76, 9 | PASS (source/edit/format) |
| `smearType` | Smear: | 348, 260, 81, 9 | PASS (source/edit/format) |
| `box013` | Swab(*) : | 27.0, 271.68, 9, 9 | PASS (source/edit/format) |
| `swabType` | Swab(*) : | 71, 274, 103, 9 | PASS (source/edit/format) |
| `box014` | Aspirate/ Fluid: | 177.02, 271.68, 9, 9 | PASS (source/edit/format) |
| `fluidType` | Aspirate/ Fluid: | 240, 274, 68, 9 | PASS (source/edit/format) |
| `box015` | Other: | 311.21, 271.68, 9, 9 | PASS (source/edit/format) |
| `specimenOther` | Other: | 344, 274, 84, 9 | PASS (source/edit/format) |
| `box016` | Clinic | 483.46, 245.01, 9, 9 | PASS (source/edit/format) |
| `box017` | Ward | 516.7, 245.01, 9, 9 | PASS (source/edit/format) |
| `box018` | Patient | 549.46, 245.01, 9, 9 | PASS (source/edit/format) |
| `box019` | Credit Account | 474.82, 258.6, 9, 9 | PASS (source/edit/format) |
| `box020` | Cash Clinic / Patient RM | 450.55, 272.28, 9, 9 | PASS (source/edit/format) |
| `cashAmount` | Cash Clinic / Patient RM | 545, 274, 39, 9 | PASS (source/edit/format) |
| `ge_3` | GE ~ 3 | 57.56, 321.11, 6.1, 12.31 | PASS (source/edit/format) |
| `ge_A` | GE ~ A | 69.82, 321.11, 6.92, 12.31 | PASS (source/edit/format) |
| `ge_B` | GE ~ B | 82.9, 321.11, 6.92, 12.31 | PASS (source/edit/format) |
| `ge_F` | GE ~ F | 96.1, 321.11, 6.51, 12.31 | PASS (source/edit/format) |
| `ge_MF` | GE ~ MF | 108.82, 321.11, 12.63, 12.31 | PASS (source/edit/format) |
| `ge_MM` | GE ~ MM | 127.66, 321.11, 14.27, 12.31 | PASS (source/edit/format) |
| `ge_72` | GE ~ 72 | 148.3, 321.11, 10.18, 12.31 | PASS (source/edit/format) |
| `ge_75F` | GE ~ 75F | 164.62, 321.11, 14.67, 12.31 | PASS (source/edit/format) |
| `ge_75M` | GE ~ 75M | 183.46, 321.11, 16.43, 12.31 | PASS (source/edit/format) |
| `box022` | GE ~ 3 / A / B / F / MF / MM / 72 / 75F / 75M | 26.4, 322.8, 9, 9 | PASS (source/edit/format) |
| `box026` | GQY ~ 3 / 5 / 8 | 26.4, 340.56, 9, 9 | PASS (source/edit/format) |
| `gqy_3` | GQY ~ 3 | 63.32, 338.87, 6.1, 12.31 | PASS (source/edit/format) |
| `gqy_5` | GQY ~ 5 | 77.62, 338.87, 6.1, 12.31 | PASS (source/edit/format) |
| `gqy_8` | GQY ~ 8 | 92.02, 338.87, 6.1, 12.31 | PASS (source/edit/format) |
| `box027` | GHY ~ 3 / 8 | 107.3, 340.56, 9, 9 | PASS (source/edit/format) |
| `ghy_3` | GHY ~ 3 | 143.85, 338.87, 6.1, 12.31 | PASS (source/edit/format) |
| `ghy_8` | GHY ~ 8 | 158.26, 338.87, 6.1, 12.31 | PASS (source/edit/format) |
| `box030` | Other : | 26.4, 357.72, 9, 9 | PASS (source/edit/format) |
| `generalOther` | Other : | 65, 358, 200, 12 | PASS (source/edit/format) |
| `box036` | UMAL | 26.4, 394.2, 9, 9 | PASS (source/edit/format) |
| `box037` | TSH | 68.66, 394.2, 9, 9 | PASS (source/edit/format) |
| `box038` | FT4 | 108.14, 394.2, 9, 9 | PASS (source/edit/format) |
| `box039` | HBS | 152.06, 394.2, 9, 9 | PASS (source/edit/format) |
| `box040` | HAV | 195.89, 394.2, 9, 9 | PASS (source/edit/format) |
| `box041` | HIV | 239.57, 394.2, 9, 9 | PASS (source/edit/format) |
| `box044` | TPAB1 | 26.4, 411.36, 9, 9 | PASS (source/edit/format) |
| `box045` | IRST | 67.94, 412.2, 9, 9 | PASS (source/edit/format) |
| `box046` | AFP | 107.42, 412.2, 9, 9 | PASS (source/edit/format) |
| `box047` | CEA | 151.34, 412.2, 9, 9 | PASS (source/edit/format) |
| `box048` | PSA | 195.17, 412.2, 9, 9 | PASS (source/edit/format) |
| `box049` | 125 | 238.85, 412.2, 9, 9 | PASS (source/edit/format) |
| `box053` | ABSI | 26.4, 429.5, 9, 9 | PASS (source/edit/format) |
| `box054` | RFLD | 67.94, 430.46, 9, 9 | PASS (source/edit/format) |
| `box055` | RFSI | 107.42, 430.46, 9, 9 | PASS (source/edit/format) |
| `box056` | VDRF | 151.34, 430.46, 9, 9 | PASS (source/edit/format) |
| `box060` | FT3 | 68.66, 448.34, 9, 9 | PASS (source/edit/format) |
| `box061` | HPYG | 108.14, 448.34, 9, 9 | PASS (source/edit/format) |
| `box062` | A1C | 152.06, 448.34, 9, 9 | PASS (source/edit/format) |
| `box063` | APOP | 195.89, 448.34, 9, 9 | PASS (source/edit/format) |
| `box064` | HCY | 239.57, 448.34, 9, 9 | PASS (source/edit/format) |
| `box068` | 153 | 68.66, 466.1, 9, 9 | PASS (source/edit/format) |
| `box069` | 199 | 108.14, 466.1, 9, 9 | PASS (source/edit/format) |
| `box070` | EBVA | 152.06, 466.1, 9, 9 | PASS (source/edit/format) |
| `otherTagOn` | Other Tag-On: | 27, 498, 239, 32 | PASS (source/edit/format) |
| `otherTests` | Other Single / Profile Test’s Code & Name: | 27, 552, 239, 49 | PASS (source/edit/format) |
| `den_1` | Dengue DEN - 1 | 555.78, 321.11, 6.1, 12.31 | PASS (source/edit/format) |
| `den_2` | Dengue DEN - 2 | 568.02, 321.11, 6.1, 12.31 | PASS (source/edit/format) |
| `den_3` | Dengue DEN - 3 | 580.38, 321.11, 6.1, 12.31 | PASS (source/edit/format) |
| `box023` | Full Blood Count FBC | 272.81, 322.8, 9, 9 | PASS (source/edit/format) |
| `box024` | Antenatal Screen AT~ | 381.91, 322.8, 9, 9 | PASS (source/edit/format) |
| `box025` | Dengue DEN - 1 / 2 / 3 | 491.62, 322.8, 9, 9 | PASS (source/edit/format) |
| `box028` | FBC w Sepsis Index FBCS | 272.81, 340.56, 9, 9 | PASS (source/edit/format) |
| `at_B` | Antenatal Screen AT~ B | 380.91, 338.87, 6.92, 12.31 | PASS (source/edit/format) |
| `at_C` | Antenatal Screen AT~ C | 396.03, 338.87, 7.33, 12.31 | PASS (source/edit/format) |
| `at_D` | Antenatal Screen AT~ D | 411.63, 338.87, 7.33, 12.31 | PASS (source/edit/format) |
| `at_E` | Antenatal Screen AT~ E | 427.11, 338.87, 6.92, 12.31 | PASS (source/edit/format) |
| `at_F` | Antenatal Screen AT~ F | 442.35, 338.87, 6.51, 12.31 | PASS (source/edit/format) |
| `at_G` | Antenatal Screen AT~ G | 457.14, 338.87, 7.74, 12.31 | PASS (source/edit/format) |
| `at_J` | Antenatal Screen AT~ J | 471.06, 339.15, 6.5, 12.04 | PASS (source/edit/format) |
| `box029` | Sexually Transmit STD~ | 491.62, 340.56, 9, 9 | PASS (source/edit/format) |
| `std_A` | Sexually Transmit STD~ A | 492.66, 356.75, 6.92, 12.31 | PASS (source/edit/format) |
| `std_B` | Sexually Transmit STD~ B | 507.78, 356.75, 6.92, 12.31 | PASS (source/edit/format) |
| `std_C` | Sexually Transmit STD~ C | 523.02, 356.75, 7.33, 12.31 | PASS (source/edit/format) |
| `std_D` | Sexually Transmit STD~ D | 540.66, 356.75, 7.33, 12.31 | PASS (source/edit/format) |
| `std_E` | Sexually Transmit STD~ E | 556.14, 356.75, 6.92, 12.31 | PASS (source/edit/format) |
| `std_G` | Sexually Transmit STD~ G | 573.42, 356.75, 7.74, 12.31 | PASS (source/edit/format) |
| `box031` | FBC w CRP FBCC | 272.81, 358.56, 9, 9 | PASS (source/edit/format) |
| `box032` | Fertility Hor. Male IFM | 381.91, 358.56, 9, 9 | PASS (source/edit/format) |
| `box033` | FB Picture w ESR FBP | 272.81, 376.56, 9, 9 | PASS (source/edit/format) |
| `box034` | Female IFF~ A / B / C / D | 381.91, 376.56, 9, 9 | PASS (source/edit/format) |
| `iff_A` | Female IFF~ A | 436.1, 374.87, 6.92, 12.31 | PASS (source/edit/format) |
| `iff_B` | Female IFF~ B | 449.19, 374.87, 6.92, 12.31 | PASS (source/edit/format) |
| `iff_C` | Female IFF~ C | 462.3, 374.87, 7.33, 12.31 | PASS (source/edit/format) |
| `iff_D` | Female IFF~ D | 473.82, 374.87, 7.33, 12.31 | PASS (source/edit/format) |
| `box035` | STD PCR Tests STP ~ | 491.62, 376.56, 9, 9 | PASS (source/edit/format) |
| `ae_A` | Anaemia AE~ A | 336.27, 392.51, 6.92, 12.31 | PASS (source/edit/format) |
| `ae_B` | Anaemia AE~ B | 351.51, 392.51, 6.92, 12.31 | PASS (source/edit/format) |
| `ae_C` | Anaemia AE~ C | 366.75, 392.51, 7.33, 12.31 | PASS (source/edit/format) |
| `stp_A` | STD PCR Tests STP ~ A | 492.66, 392.51, 6.92, 12.31 | PASS (source/edit/format) |
| `stp_B` | STD PCR Tests STP ~ B | 511.86, 392.51, 6.92, 12.31 | PASS (source/edit/format) |
| `stp_C` | STD PCR Tests STP ~ C | 531.18, 392.51, 7.33, 12.31 | PASS (source/edit/format) |
| `stp_D` | STD PCR Tests STP ~ D | 550.86, 392.51, 7.33, 12.31 | PASS (source/edit/format) |
| `stp_E` | STD PCR Tests STP ~ E | 570.54, 392.51, 6.92, 12.31 | PASS (source/edit/format) |
| `box042` | Anaemia AE~ A / B / C | 272.81, 394.2, 9, 9 | PASS (source/edit/format) |
| `box043` | Menstrual Cycle MCS | 381.91, 394.2, 9, 9 | PASS (source/edit/format) |
| `box050` | Thalassaemia THL~ A / B | 272.81, 412.08, 9, 9 | PASS (source/edit/format) |
| `thl_A` | Thalassaemia THL~ A | 353.19, 410.39, 6.92, 12.31 | PASS (source/edit/format) |
| `thl_B` | Thalassaemia THL~ B | 366.27, 410.39, 6.92, 12.31 | PASS (source/edit/format) |
| `box051` | Menopause MEH - A / B | 381.91, 412.2, 9, 9 | PASS (source/edit/format) |
| `meh_A` | Menopause MEH - A | 455.46, 410.51, 6.92, 12.31 | PASS (source/edit/format) |
| `meh_B` | Menopause MEH - B | 468.54, 410.51, 6.92, 12.31 | PASS (source/edit/format) |
| `box052` | C & S Stool CSTO | 491.62, 412.2, 9, 9 | PASS (source/edit/format) |
| `agecr_F` | Rejuvena. AGECR - F | 460.02, 428.77, 6.51, 12.31 | PASS (source/edit/format) |
| `agecr_M` | Rejuvena. AGECR - M | 472.74, 428.77, 8.15, 12.31 | PASS (source/edit/format) |
| `box057` | General Chemistry GBS | 272.81, 430.22, 9, 9 | PASS (source/edit/format) |
| `box058` | Rejuvena. AGECR - F / M | 381.91, 430.46, 9, 9 | PASS (source/edit/format) |
| `box059` | C & S Swab (*) CSWA | 491.62, 430.46, 9, 9 | PASS (source/edit/format) |
| `box065` | Lipids Profile LIP | 272.81, 448.34, 9, 9 | PASS (source/edit/format) |
| `box066` | Liver Function Tests LFT | 381.91, 448.34, 9, 9 | PASS (source/edit/format) |
| `box067` | C & S Urine CURI | 491.62, 448.34, 9, 9 | PASS (source/edit/format) |
| `box071` | Atherogenic Risk ATR~ | 272.81, 465.98, 9, 9 | PASS (source/edit/format) |
| `box072` | Hep ABC Screen HABC | 381.91, 466.1, 9, 9 | PASS (source/edit/format) |
| `box073` | Arthritis Studies ART | 491.62, 466.1, 9, 9 | PASS (source/edit/format) |
| `atr_A` | Atherogenic Risk ATR~ A | 273.85, 482.17, 6.92, 12.31 | PASS (source/edit/format) |
| `atr_B` | Atherogenic Risk ATR~ B | 291.01, 482.17, 6.92, 12.31 | PASS (source/edit/format) |
| `atr_C` | Atherogenic Risk ATR~ C | 308.29, 482.17, 7.33, 12.31 | PASS (source/edit/format) |
| `atr_D` | Atherogenic Risk ATR~ D | 325.95, 482.17, 7.33, 12.31 | PASS (source/edit/format) |
| `atr_E` | Atherogenic Risk ATR~ E | 343.47, 482.17, 6.92, 12.31 | PASS (source/edit/format) |
| `atr_F` | Atherogenic Risk ATR~ F | 360.75, 482.17, 6.51, 12.31 | PASS (source/edit/format) |
| `box074` | Hep B Screen Ag&Ab HBS | 381.91, 483.86, 9, 9 | PASS (source/edit/format) |
| `box075` | Arthritis Screen ARSC | 491.62, 483.86, 9, 9 | PASS (source/edit/format) |
| `box076` | Cardiac Markers A CDMA | 272.81, 501.62, 9, 9 | PASS (source/edit/format) |
| `box077` | Hep B Treatment HBT | 381.91, 501.62, 9, 9 | PASS (source/edit/format) |
| `box078` | Allergen 64 items AE64 | 491.62, 501.62, 9, 9 | PASS (source/edit/format) |
| `dd_A` | Diabetes Dia. DD~ A | 346.11, 517.69, 6.92, 12.31 | PASS (source/edit/format) |
| `dd_B` | Diabetes Dia. DD~ B | 357.27, 517.69, 6.92, 12.31 | PASS (source/edit/format) |
| `dd_C` | Diabetes Dia. DD~ C | 368.31, 517.69, 7.33, 12.31 | PASS (source/edit/format) |
| `box079` | Diabetes Dia. DD~ A / B / C | 272.81, 519.38, 9, 9 | PASS (source/edit/format) |
| `box080` | Hep Immuno Status HIS | 381.91, 519.38, 9, 9 | PASS (source/edit/format) |
| `box081` | Allergen 107 items AE107 | 491.62, 519.38, 9, 9 | PASS (source/edit/format) |
| `box082` | Diabetes Care Profile DCP | 272.81, 537.14, 9, 9 | PASS (source/edit/format) |
| `box083` | Renal Function Tests RFT | 381.91, 537.14, 9, 9 | PASS (source/edit/format) |
| `box084` | Food Hypersen. IgG AG90 | 491.62, 537.14, 9, 9 | PASS (source/edit/format) |
| `fw_M3` | Foreign Worker FW~ M3 | 569.81, 553.21, 12.23, 12.31 | PASS (source/edit/format) |
| `fw_F3` | Foreign Worker FW~ F3 | 583.88, 553.21, 10.66, 12.31 | PASS (source/edit/format) |
| `box085` | Dyspepsia Studies DYSP | 273.41, 554.9, 9, 9 | PASS (source/edit/format) |
| `box086` | Renal Funct. Studies RFS | 381.91, 554.9, 9, 9 | PASS (source/edit/format) |
| `box087` | Foreign Worker FW~M3/ F3 | 491.62, 554.9, 9, 9 | PASS (source/edit/format) |
| `box088` | Thyroid Function TF~ A / B | 272.81, 572.66, 9, 9 | PASS (source/edit/format) |
| `tf_A` | Thyroid Function TF~ A | 355.34, 570.97, 6.92, 12.31 | PASS (source/edit/format) |
| `tf_B` | Thyroid Function TF~ B | 366.39, 570.97, 6.92, 12.31 | PASS (source/edit/format) |
| `box089` | Dialysis DIM~ 1 / 2 / 3 / 4 | 381.19, 572.66, 9, 9 | PASS (source/edit/format) |
| `dim_1` | Dialysis DIM~ 1 | 440.67, 570.97, 6.1, 12.31 | PASS (source/edit/format) |
| `dim_2` | Dialysis DIM~ 2 | 452.91, 570.97, 6.1, 12.31 | PASS (source/edit/format) |
| `dim_3` | Dialysis DIM~ 3 | 465.18, 570.97, 6.1, 12.31 | PASS (source/edit/format) |
| `dim_4` | Dialysis DIM~ 4 | 475.5, 570.97, 6.1, 12.31 | PASS (source/edit/format) |
| `box090` | HPV Screen HPVS | 490.9, 572.66, 9, 9 | PASS (source/edit/format) |
| `ame_A` | Amenorrhoea AME~ A | 353.92, 588.73, 6.92, 12.31 | PASS (source/edit/format) |
| `ame_B` | Amenorrhoea AME~ B | 365.07, 588.73, 6.92, 12.31 | PASS (source/edit/format) |
| `box091` | Amenorrhoea AME~ A / B | 272.81, 590.42, 9, 9 | PASS (source/edit/format) |
| `box092` | Dialysis Virology DIVA | 381.19, 590.42, 9, 9 | PASS (source/edit/format) |
| `box093` | HPV Genotype HPVD | 490.9, 590.42, 9, 9 | PASS (source/edit/format) |
| `box094` | PAP Smear PAP | 197.69, 607.49, 9, 9 | PASS (source/edit/format) |
| `box095` | Liquid PAP PALP | 280.25, 607.49, 9, 9 | PASS (source/edit/format) |
| `box096` | Cervical Cancer A CXC | 367.27, 607.49, 9, 9 | PASS (source/edit/format) |
| `box097` | Cervical Cancer B CXCQ | 476.02, 607.49, 9, 9 | PASS (source/edit/format) |
| `box101` | Post Fornix | 90.62, 623.67, 9, 9 | PASS (source/edit/format) |
| `box098` | Cervix | 26.4, 634.83, 9, 9 | PASS (source/edit/format) |
| `box102` | Lat. Vag. Wall | 90.62, 636.03, 9, 9 | PASS (source/edit/format) |
| `box099` | Endocervix | 26.4, 647.19, 9, 9 | PASS (source/edit/format) |
| `box103` | Others: | 90.62, 648.39, 9, 9 | PASS (source/edit/format) |
| `siteOther` | Others: | 127, 650, 42, 9 | PASS (source/edit/format) |
| `box100` | Vault | 26.4, 659.55, 9, 9 | PASS (source/edit/format) |
| `box107` | Cervicitis | 244.01, 623.67, 9, 9 | PASS (source/edit/format) |
| `box104` | Normal | 175.1, 635.43, 9, 9 | PASS (source/edit/format) |
| `box108` | Polyp | 244.01, 636.03, 9, 9 | PASS (source/edit/format) |
| `box105` | Erosion | 175.1, 647.79, 9, 9 | PASS (source/edit/format) |
| `box109` | Malignant | 244.01, 648.39, 9, 9 | PASS (source/edit/format) |
| `box106` | Discharge | 175.1, 660.15, 9, 9 | PASS (source/edit/format) |
| `box110` | Cautery | 244.01, 660.75, 9, 9 | PASS (source/edit/format) |
| `box114` | Post-irradiation | 386.83, 623.67, 9, 9 | PASS (source/edit/format) |
| `box118` | L.M.P.: dd / mm / yyyy | 475.66, 623.67, 9, 9 | PASS (source/edit/format) |
| `lmp` | L.M.P.: | 510, 625, 82, 9 | PASS (source/edit/format) |
| `box111` | Routine | 308.21, 634.83, 9, 9 | PASS (source/edit/format) |
| `box115` | Menopausal | 386.83, 636.03, 9, 9 | PASS (source/edit/format) |
| `box119` | Last PAP: dd / mm / yyyy | 475.66, 636.03, 9, 9 | PASS (source/edit/format) |
| `lastPap` | Last PAP: | 518, 637, 74, 9 | PASS (source/edit/format) |
| `box112` | Pregnant | 308.21, 647.19, 9, 9 | PASS (source/edit/format) |
| `box116` | I.U.C.D. present | 386.83, 648.39, 9, 9 | PASS (source/edit/format) |
| `gynOther` | Other: | 478, 657, 113, 13 | PASS (source/edit/format) |
| `box113` | Postnatal | 308.21, 659.55, 9, 9 | PASS (source/edit/format) |
| `box117` | H.R.T. | 386.83, 660.75, 9, 9 | PASS (source/edit/format) |
| `box120` | Histology | 26.4, 676.61, 9, 9 | PASS (source/edit/format) |
| `box121` | Cytology (Non-Gynae) | 89.54, 676.61, 9, 9 | PASS (source/edit/format) |
| `specialStains` | Special Stains: | 252, 678, 191, 10 | PASS (source/edit/format) |
| `testCode` | Specify Test Code : | 516, 678, 74, 10 | PASS (source/edit/format) |
| `specimenSite` | Specimen Type & Site: | 27, 704, 565, 11 | PASS (source/edit/format) |
| `history` | Clinical History / Indication / Drug Therapy: | 27, 735, 352, 36 | PASS (source/edit/format) |
| `officeDateTime` | Date & Time: | 435, 736, 156, 10 | PASS (source/edit/format) |
| `officeRemarks` | Remarks: | 420, 748, 171, 10 | PASS (source/edit/format) |
| `registeredBy` | Registered by: | 439, 760, 152, 10 | PASS (source/edit/format) |
