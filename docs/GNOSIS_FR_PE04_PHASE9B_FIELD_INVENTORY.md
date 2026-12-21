# FR-PE04 Rev 05: source-to-field inventory (Phase 9B)

Official source: `public/templates/gnosis/FR-PE04-Rev05.pdf`. SHA-256: `bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923`. One 612 x 792 point page, no AcroForm widgets. This official page is Page 2 of the combined synthetic layout; it is not a two-page source PDF.

## Coverage and interpretation

Visually inspected the complete source. All 121 square glyphs are accounted for: 119 editable tick/count boxes and two examples in instructions. The 73 printed circle-options are individually editable. The 33 text/blank regions include grouped patient-name character cells, open code/name tables, practitioner notation and lab-office spaces. Total: **225 editable controls**. Grouped blank rows are multiline fields, not inferred clinical schemas.

Every source text line is transcribed below; the original logo, borders, shading, character-cell grid, blank table divisions and instruction-circle graphic remain visible in the source facsimile and print background. They are presentation elements, not missing controls. The two instruction boxes and the type/origin underline in the specimen instruction are illustrative; the actual specimen blanks are separate controls. No declaration/consent paragraph is printed. No declaration has been invented.

The practitioner area is a synthetic text notation region, **not** an electronic signature/stamp capture or evidence of authority. The barcode region accepts synthetic notation only and does not generate a barcode. Lab Office Use fields are editable only in this isolated preview, not granted to clinic users in the application.

## Editable inventory

Coordinates use official PDF points, top-left origin: x, y, width, height. IDs match UI controls and print overlays. `mark` = printed tick box, `circle` = printed circle option, `specimen` = tick or numeric count. All default to unspecified. Sections follow the source top-to-bottom, reading the left General Profiles/Tag-On column before the Commonly Used Profiles columns. No code is mapped to a package.

### Gnosis Laboratories Malaysia

Pending dependencies: BR09, BR18; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `barcode` | RESERVED FOR BARCODE LABEL | text | 465, 56, 103, 14 |

### Patient Information

Pending dependencies: BR06, BR07, BR15; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `patientName` | Patient’s Name (Block Letter): | text | 27, 126, 353, 30 |
| `identity` | IC / Passport No.: | text | 126, 160, 252, 11 |
| `reference` | Your Reference: | text | 126, 176, 252, 11 |
| `dob` | DoB: | date | 51, 192, 110, 11 |
| `age` | Age: | integer | 188, 192, 36, 11 |
| `gender_M` | Gender: M | circle | 264.37, 191.0, 8.15, 12.31 |
| `gender_F` | Gender: F | circle | 282.13, 191.0, 6.51, 12.31 |
| `ethnic` | Ethnic: | text | 332, 192, 48, 11 |

### Doctor’s Name, Signature & Clinic’s Code & Stamp

Pending dependencies: BR08, BR09; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `clinicCode` | Clinic Code: | text | 433, 115, 71, 13 |
| `doctorNotation` | Doctor’s Name, Signature & Clinic’s Code & Stamp | area | 389, 134, 201, 66 |

### Specimen Note

Pending dependencies: BR03, BR04, BR05, BR10; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `box002` | URGENT | mark | 387.43, 209.31, 9, 9 |
| `period_am` | am / pm am | circle | 232.33, 226.88, 12.23, 12.31 |
| `period_pm` | am / pm pm | circle | 248.77, 226.88, 12.25, 12.31 |
| `fasting_Yes` | Fasting: Yes / No Yes | circle | 307.78, 226.88, 14.69, 12.31 |
| `fasting_No` | Fasting: Yes / No No | circle | 328.71, 226.88, 11.39, 12.31 |
| `urgentContact` | Result via Tel. / WhatsApp Text / Email: | text | 389, 229, 201, 10 |
| `collectionDate` | Collection Date: | date | 80, 230, 87, 10 |
| `collectionTime` | Time: | time | 190, 230, 40, 10 |
| `box003` | EDTA (Purple) | specimen | 49.92, 244.29, 9, 9 |
| `box004` | Plain (Yellow) | specimen | 117.26, 244.29, 9, 9 |
| `box005` | Fluoride (Grey) | specimen | 181.58, 244.29, 9, 9 |
| `box006` | Citrate (Blue) | specimen | 248.57, 244.29, 9, 9 |
| `box007` | Other: | specimen | 311.21, 244.29, 9, 9 |
| `bloodOther` | Blood: Other: | text | 348, 246, 81, 9 |
| `box008` | Urine | specimen | 27.0, 258.0, 9, 9 |
| `box009` | Faeces | specimen | 61.8, 258.0, 9, 9 |
| `box010` | Sputum | specimen | 103.22, 258.0, 9, 9 |
| `box011` | Special Collection Kit: | specimen | 145.94, 258.0, 9, 9 |
| `box012` | Smear: | specimen | 310.37, 258.0, 9, 9 |
| `kitType` | Special Collection Kit: | text | 232, 260, 76, 9 |
| `smearType` | Smear: | text | 348, 260, 81, 9 |
| `box013` | Swab(*) : | specimen | 27.0, 271.68, 9, 9 |
| `swabType` | Swab(*) : | text | 71, 274, 103, 9 |
| `box014` | Aspirate/ Fluid: | specimen | 177.02, 271.68, 9, 9 |
| `fluidType` | Aspirate/ Fluid: | text | 240, 274, 68, 9 |
| `box015` | Other: | specimen | 311.21, 271.68, 9, 9 |
| `specimenOther` | Other: | text | 344, 274, 84, 9 |

### 2nd Copy / Bill to

Pending dependencies: BR11, BR12; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `box016` | Clinic | mark | 483.46, 245.01, 9, 9 |
| `box017` | Ward | mark | 516.7, 245.01, 9, 9 |
| `box018` | Patient | mark | 549.46, 245.01, 9, 9 |
| `box019` | Credit Account | mark | 474.82, 258.6, 9, 9 |
| `box020` | Cash Clinic / Patient RM | mark | 450.55, 272.28, 9, 9 |
| `cashAmount` | Cash Clinic / Patient RM | amount | 545, 274, 39, 9 |

### General Profiles

Pending dependencies: BR01, BR02, BR14; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `ge_3` | GE ~ 3 | circle | 57.56, 321.11, 6.1, 12.31 |
| `ge_A` | GE ~ A | circle | 69.82, 321.11, 6.92, 12.31 |
| `ge_B` | GE ~ B | circle | 82.9, 321.11, 6.92, 12.31 |
| `ge_F` | GE ~ F | circle | 96.1, 321.11, 6.51, 12.31 |
| `ge_MF` | GE ~ MF | circle | 108.82, 321.11, 12.63, 12.31 |
| `ge_MM` | GE ~ MM | circle | 127.66, 321.11, 14.27, 12.31 |
| `ge_72` | GE ~ 72 | circle | 148.3, 321.11, 10.18, 12.31 |
| `ge_75F` | GE ~ 75F | circle | 164.62, 321.11, 14.67, 12.31 |
| `ge_75M` | GE ~ 75M | circle | 183.46, 321.11, 16.43, 12.31 |
| `box022` | GE ~ 3 / A / B / F / MF / MM / 72 / 75F / 75M | mark | 26.4, 322.8, 9, 9 |
| `box026` | GQY ~ 3 / 5 / 8 | mark | 26.4, 340.56, 9, 9 |
| `gqy_3` | GQY ~ 3 | circle | 63.32, 338.87, 6.1, 12.31 |
| `gqy_5` | GQY ~ 5 | circle | 77.62, 338.87, 6.1, 12.31 |
| `gqy_8` | GQY ~ 8 | circle | 92.02, 338.87, 6.1, 12.31 |
| `box027` | GHY ~ 3 / 8 | mark | 107.3, 340.56, 9, 9 |
| `ghy_3` | GHY ~ 3 | circle | 143.85, 338.87, 6.1, 12.31 |
| `ghy_8` | GHY ~ 8 | circle | 158.26, 338.87, 6.1, 12.31 |
| `box030` | Other : | mark | 26.4, 357.72, 9, 9 |
| `generalOther` | Other : | text | 65, 358, 200, 12 |

### Optional Tag-On for GQY 3 / 5 / 8 & GHY 3 / 8:

Pending dependencies: BR01, BR02, BR14; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `box036` | UMAL | mark | 26.4, 394.2, 9, 9 |
| `box037` | TSH | mark | 68.66, 394.2, 9, 9 |
| `box038` | FT4 | mark | 108.14, 394.2, 9, 9 |
| `box039` | HBS | mark | 152.06, 394.2, 9, 9 |
| `box040` | HAV | mark | 195.89, 394.2, 9, 9 |
| `box041` | HIV | mark | 239.57, 394.2, 9, 9 |
| `box044` | TPAB1 | mark | 26.4, 411.36, 9, 9 |
| `box045` | IRST | mark | 67.94, 412.2, 9, 9 |
| `box046` | AFP | mark | 107.42, 412.2, 9, 9 |
| `box047` | CEA | mark | 151.34, 412.2, 9, 9 |
| `box048` | PSA | mark | 195.17, 412.2, 9, 9 |
| `box049` | 125 | mark | 238.85, 412.2, 9, 9 |
| `box053` | ABSI | mark | 26.4, 429.5, 9, 9 |
| `box054` | RFLD | mark | 67.94, 430.46, 9, 9 |
| `box055` | RFSI | mark | 107.42, 430.46, 9, 9 |
| `box056` | VDRF | mark | 151.34, 430.46, 9, 9 |
| `box060` | FT3 | mark | 68.66, 448.34, 9, 9 |
| `box061` | HPYG | mark | 108.14, 448.34, 9, 9 |
| `box062` | A1C | mark | 152.06, 448.34, 9, 9 |
| `box063` | APOP | mark | 195.89, 448.34, 9, 9 |
| `box064` | HCY | mark | 239.57, 448.34, 9, 9 |
| `box068` | 153 | mark | 68.66, 466.1, 9, 9 |
| `box069` | 199 | mark | 108.14, 466.1, 9, 9 |
| `box070` | EBVA | mark | 152.06, 466.1, 9, 9 |
| `otherTagOn` | Other Tag-On: | area | 27, 498, 239, 32 |

### Other Single / Profile Test?s Code & Name:

Pending dependencies: BR01, BR14; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `otherTests` | Other Single / Profile Test’s Code & Name: | area | 27, 552, 239, 49 |

### Commonly Used Profiles

Pending dependencies: BR01, BR14; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `den_1` | Dengue DEN - 1 | circle | 555.78, 321.11, 6.1, 12.31 |
| `den_2` | Dengue DEN - 2 | circle | 568.02, 321.11, 6.1, 12.31 |
| `den_3` | Dengue DEN - 3 | circle | 580.38, 321.11, 6.1, 12.31 |
| `box023` | Full Blood Count FBC | mark | 272.81, 322.8, 9, 9 |
| `box024` | Antenatal Screen AT~ | mark | 381.91, 322.8, 9, 9 |
| `box025` | Dengue DEN - 1 / 2 / 3 | mark | 491.62, 322.8, 9, 9 |
| `box028` | FBC w Sepsis Index FBCS | mark | 272.81, 340.56, 9, 9 |
| `at_B` | Antenatal Screen AT~ B | circle | 380.91, 338.87, 6.92, 12.31 |
| `at_C` | Antenatal Screen AT~ C | circle | 396.03, 338.87, 7.33, 12.31 |
| `at_D` | Antenatal Screen AT~ D | circle | 411.63, 338.87, 7.33, 12.31 |
| `at_E` | Antenatal Screen AT~ E | circle | 427.11, 338.87, 6.92, 12.31 |
| `at_F` | Antenatal Screen AT~ F | circle | 442.35, 338.87, 6.51, 12.31 |
| `at_G` | Antenatal Screen AT~ G | circle | 457.14, 338.87, 7.74, 12.31 |
| `at_J` | Antenatal Screen AT~ J | circle | 471.06, 339.15, 6.5, 12.04 |
| `box029` | Sexually Transmit STD~ | mark | 491.62, 340.56, 9, 9 |
| `std_A` | Sexually Transmit STD~ A | circle | 492.66, 356.75, 6.92, 12.31 |
| `std_B` | Sexually Transmit STD~ B | circle | 507.78, 356.75, 6.92, 12.31 |
| `std_C` | Sexually Transmit STD~ C | circle | 523.02, 356.75, 7.33, 12.31 |
| `std_D` | Sexually Transmit STD~ D | circle | 540.66, 356.75, 7.33, 12.31 |
| `std_E` | Sexually Transmit STD~ E | circle | 556.14, 356.75, 6.92, 12.31 |
| `std_G` | Sexually Transmit STD~ G | circle | 573.42, 356.75, 7.74, 12.31 |
| `box031` | FBC w CRP FBCC | mark | 272.81, 358.56, 9, 9 |
| `box032` | Fertility Hor. Male IFM | mark | 381.91, 358.56, 9, 9 |
| `box033` | FB Picture w ESR FBP | mark | 272.81, 376.56, 9, 9 |
| `box034` | Female IFF~ A / B / C / D | mark | 381.91, 376.56, 9, 9 |
| `iff_A` | Female IFF~ A | circle | 436.1, 374.87, 6.92, 12.31 |
| `iff_B` | Female IFF~ B | circle | 449.19, 374.87, 6.92, 12.31 |
| `iff_C` | Female IFF~ C | circle | 462.3, 374.87, 7.33, 12.31 |
| `iff_D` | Female IFF~ D | circle | 473.82, 374.87, 7.33, 12.31 |
| `box035` | STD PCR Tests STP ~ | mark | 491.62, 376.56, 9, 9 |
| `ae_A` | Anaemia AE~ A | circle | 336.27, 392.51, 6.92, 12.31 |
| `ae_B` | Anaemia AE~ B | circle | 351.51, 392.51, 6.92, 12.31 |
| `ae_C` | Anaemia AE~ C | circle | 366.75, 392.51, 7.33, 12.31 |
| `stp_A` | STD PCR Tests STP ~ A | circle | 492.66, 392.51, 6.92, 12.31 |
| `stp_B` | STD PCR Tests STP ~ B | circle | 511.86, 392.51, 6.92, 12.31 |
| `stp_C` | STD PCR Tests STP ~ C | circle | 531.18, 392.51, 7.33, 12.31 |
| `stp_D` | STD PCR Tests STP ~ D | circle | 550.86, 392.51, 7.33, 12.31 |
| `stp_E` | STD PCR Tests STP ~ E | circle | 570.54, 392.51, 6.92, 12.31 |
| `box042` | Anaemia AE~ A / B / C | mark | 272.81, 394.2, 9, 9 |
| `box043` | Menstrual Cycle MCS | mark | 381.91, 394.2, 9, 9 |
| `box050` | Thalassaemia THL~ A / B | mark | 272.81, 412.08, 9, 9 |
| `thl_A` | Thalassaemia THL~ A | circle | 353.19, 410.39, 6.92, 12.31 |
| `thl_B` | Thalassaemia THL~ B | circle | 366.27, 410.39, 6.92, 12.31 |
| `box051` | Menopause MEH - A / B | mark | 381.91, 412.2, 9, 9 |
| `meh_A` | Menopause MEH - A | circle | 455.46, 410.51, 6.92, 12.31 |
| `meh_B` | Menopause MEH - B | circle | 468.54, 410.51, 6.92, 12.31 |
| `box052` | C & S Stool CSTO | mark | 491.62, 412.2, 9, 9 |
| `agecr_F` | Rejuvena. AGECR - F | circle | 460.02, 428.77, 6.51, 12.31 |
| `agecr_M` | Rejuvena. AGECR - M | circle | 472.74, 428.77, 8.15, 12.31 |
| `box057` | General Chemistry GBS | mark | 272.81, 430.22, 9, 9 |
| `box058` | Rejuvena. AGECR - F / M | mark | 381.91, 430.46, 9, 9 |
| `box059` | C & S Swab (*) CSWA | mark | 491.62, 430.46, 9, 9 |
| `box065` | Lipids Profile LIP | mark | 272.81, 448.34, 9, 9 |
| `box066` | Liver Function Tests LFT | mark | 381.91, 448.34, 9, 9 |
| `box067` | C & S Urine CURI | mark | 491.62, 448.34, 9, 9 |
| `box071` | Atherogenic Risk ATR~ | mark | 272.81, 465.98, 9, 9 |
| `box072` | Hep ABC Screen HABC | mark | 381.91, 466.1, 9, 9 |
| `box073` | Arthritis Studies ART | mark | 491.62, 466.1, 9, 9 |
| `atr_A` | Atherogenic Risk ATR~ A | circle | 273.85, 482.17, 6.92, 12.31 |
| `atr_B` | Atherogenic Risk ATR~ B | circle | 291.01, 482.17, 6.92, 12.31 |
| `atr_C` | Atherogenic Risk ATR~ C | circle | 308.29, 482.17, 7.33, 12.31 |
| `atr_D` | Atherogenic Risk ATR~ D | circle | 325.95, 482.17, 7.33, 12.31 |
| `atr_E` | Atherogenic Risk ATR~ E | circle | 343.47, 482.17, 6.92, 12.31 |
| `atr_F` | Atherogenic Risk ATR~ F | circle | 360.75, 482.17, 6.51, 12.31 |
| `box074` | Hep B Screen Ag&Ab HBS | mark | 381.91, 483.86, 9, 9 |
| `box075` | Arthritis Screen ARSC | mark | 491.62, 483.86, 9, 9 |
| `box076` | Cardiac Markers A CDMA | mark | 272.81, 501.62, 9, 9 |
| `box077` | Hep B Treatment HBT | mark | 381.91, 501.62, 9, 9 |
| `box078` | Allergen 64 items AE64 | mark | 491.62, 501.62, 9, 9 |
| `dd_A` | Diabetes Dia. DD~ A | circle | 346.11, 517.69, 6.92, 12.31 |
| `dd_B` | Diabetes Dia. DD~ B | circle | 357.27, 517.69, 6.92, 12.31 |
| `dd_C` | Diabetes Dia. DD~ C | circle | 368.31, 517.69, 7.33, 12.31 |
| `box079` | Diabetes Dia. DD~ A / B / C | mark | 272.81, 519.38, 9, 9 |
| `box080` | Hep Immuno Status HIS | mark | 381.91, 519.38, 9, 9 |
| `box081` | Allergen 107 items AE107 | mark | 491.62, 519.38, 9, 9 |
| `box082` | Diabetes Care Profile DCP | mark | 272.81, 537.14, 9, 9 |
| `box083` | Renal Function Tests RFT | mark | 381.91, 537.14, 9, 9 |
| `box084` | Food Hypersen. IgG AG90 | mark | 491.62, 537.14, 9, 9 |
| `fw_M3` | Foreign Worker FW~ M3 | circle | 569.81, 553.21, 12.23, 12.31 |
| `fw_F3` | Foreign Worker FW~ F3 | circle | 583.88, 553.21, 10.66, 12.31 |
| `box085` | Dyspepsia Studies DYSP | mark | 273.41, 554.9, 9, 9 |
| `box086` | Renal Funct. Studies RFS | mark | 381.91, 554.9, 9, 9 |
| `box087` | Foreign Worker FW~M3/ F3 | mark | 491.62, 554.9, 9, 9 |
| `box088` | Thyroid Function TF~ A / B | mark | 272.81, 572.66, 9, 9 |
| `tf_A` | Thyroid Function TF~ A | circle | 355.34, 570.97, 6.92, 12.31 |
| `tf_B` | Thyroid Function TF~ B | circle | 366.39, 570.97, 6.92, 12.31 |
| `box089` | Dialysis DIM~ 1 / 2 / 3 / 4 | mark | 381.19, 572.66, 9, 9 |
| `dim_1` | Dialysis DIM~ 1 | circle | 440.67, 570.97, 6.1, 12.31 |
| `dim_2` | Dialysis DIM~ 2 | circle | 452.91, 570.97, 6.1, 12.31 |
| `dim_3` | Dialysis DIM~ 3 | circle | 465.18, 570.97, 6.1, 12.31 |
| `dim_4` | Dialysis DIM~ 4 | circle | 475.5, 570.97, 6.1, 12.31 |
| `box090` | HPV Screen HPVS | mark | 490.9, 572.66, 9, 9 |
| `ame_A` | Amenorrhoea AME~ A | circle | 353.92, 588.73, 6.92, 12.31 |
| `ame_B` | Amenorrhoea AME~ B | circle | 365.07, 588.73, 6.92, 12.31 |
| `box091` | Amenorrhoea AME~ A / B | mark | 272.81, 590.42, 9, 9 |
| `box092` | Dialysis Virology DIVA | mark | 381.19, 590.42, 9, 9 |
| `box093` | HPV Genotype HPVD | mark | 490.9, 590.42, 9, 9 |

### Histology & Cytology / Cytology (Gynaecology):

Pending dependencies: BR03, BR13, BR14; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `box094` | PAP Smear PAP | mark | 197.69, 607.49, 9, 9 |
| `box095` | Liquid PAP PALP | mark | 280.25, 607.49, 9, 9 |
| `box096` | Cervical Cancer A CXC | mark | 367.27, 607.49, 9, 9 |
| `box097` | Cervical Cancer B CXCQ | mark | 476.02, 607.49, 9, 9 |

### Site:

Pending dependencies: BR03, BR14; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `box101` | Post Fornix | mark | 90.62, 623.67, 9, 9 |
| `box098` | Cervix | mark | 26.4, 634.83, 9, 9 |
| `box102` | Lat. Vag. Wall | mark | 90.62, 636.03, 9, 9 |
| `box099` | Endocervix | mark | 26.4, 647.19, 9, 9 |
| `box103` | Others: | mark | 90.62, 648.39, 9, 9 |
| `siteOther` | Others: | text | 127, 650, 42, 9 |
| `box100` | Vault | mark | 26.4, 659.55, 9, 9 |

### Clinical:

Pending dependencies: BR13, BR14; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `box107` | Cervicitis | mark | 244.01, 623.67, 9, 9 |
| `box104` | Normal | mark | 175.1, 635.43, 9, 9 |
| `box108` | Polyp | mark | 244.01, 636.03, 9, 9 |
| `box105` | Erosion | mark | 175.1, 647.79, 9, 9 |
| `box109` | Malignant | mark | 244.01, 648.39, 9, 9 |
| `box106` | Discharge | mark | 175.1, 660.15, 9, 9 |
| `box110` | Cautery | mark | 244.01, 660.75, 9, 9 |

### Indication:

Pending dependencies: BR13, BR14; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `box114` | Post-irradiation | mark | 386.83, 623.67, 9, 9 |
| `box118` | L.M.P.: dd / mm / yyyy | mark | 475.66, 623.67, 9, 9 |
| `lmp` | L.M.P.: | date | 510, 625, 82, 9 |
| `box111` | Routine | mark | 308.21, 634.83, 9, 9 |
| `box115` | Menopausal | mark | 386.83, 636.03, 9, 9 |
| `box119` | Last PAP: dd / mm / yyyy | mark | 475.66, 636.03, 9, 9 |
| `lastPap` | Last PAP: | date | 518, 637, 74, 9 |
| `box112` | Pregnant | mark | 308.21, 647.19, 9, 9 |
| `box116` | I.U.C.D. present | mark | 386.83, 648.39, 9, 9 |
| `gynOther` | Other: | area | 478, 657, 113, 13 |
| `box113` | Postnatal | mark | 308.21, 659.55, 9, 9 |
| `box117` | H.R.T. | mark | 386.83, 660.75, 9, 9 |

### Histology / Cytology (Non-Gynae)

Pending dependencies: BR03, BR13, BR14; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `box120` | Histology | mark | 26.4, 676.61, 9, 9 |
| `box121` | Cytology (Non-Gynae) | mark | 89.54, 676.61, 9, 9 |
| `specialStains` | Special Stains: | text | 252, 678, 191, 10 |
| `testCode` | Specify Test Code : | text | 516, 678, 74, 10 |
| `specimenSite` | Specimen Type & Site: | area | 27, 704, 565, 11 |

### Clinical History / Indication / Drug Therapy:

Pending dependencies: BR13; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `history` | Clinical History / Indication / Drug Therapy: | area | 27, 735, 352, 36 |

### Lab Office Use

Pending dependencies: BR14, BR19; BR15 requiredness applies throughout.

| ID | Official label / option | Control | Print region |
| --- | --- | --- | --- |
| `officeDateTime` | Date & Time: | text | 435, 736, 156, 10 |
| `officeRemarks` | Remarks: | text | 420, 748, 171, 10 |
| `registeredBy` | Registered by: | text | 439, 760, 152, 10 |

## Full source text cross-check

The following 141 nonblank PDF text lines include static headings, instructions, contact details, copy designations and document references, as well as field labels. Text extraction reading order is retained here; UI section order is based on visual layout. Source spellings such as "While copy", "Sexually Transmit", "Rejuvena." and "GQY/H8" are not silently corrected.

| Source line | Text | Bounding box x0,y0,x1,y1 |
| --- | --- | --- |
| 1 | TEST REQUISITION FORM (General) | 22.68, 79.82, 222.29, 93.88 |
| 2 | Patient Information | 27.0, 97.44, 96.28, 107.75 |
| 3 | Doctor’s Name, Signature & Clinic’s Code & Stamp | 387.43, 97.44, 567.95, 107.75 |
| 4 | Patient’s Name (Block Letter): | 27.0, 112.56, 127.11, 122.87 |
| 5 | Clinic Code: | 387.43, 113.52, 431.36, 123.83 |
| 6 | IC / Passport No.: | 27.0, 159.72, 87.28, 170.03 |
| 7 | Your Reference: | 27.0, 175.8, 84.88, 186.11 |
| 8 | DoB: | 27.0, 192.0, 45.49, 202.31 |
| 9 | dd    /   mm   /   yyyy | 52.8, 192.0, 137.31, 202.31 |
| 10 | Age: | 168.38, 192.0, 192.87, 202.31 |
| 11 | Gender: | 227.69, 192.0, 256.38, 202.31 |
| 12 | M | 265.37, 192.0, 273.54, 202.31 |
| 13 | F | 283.13, 192.0, 289.74, 202.31 |
| 14 | Ethnic: | 297.53, 192.0, 322.14, 202.31 |
| 15 | Specimen Note: √ Tick or specify number at  □ box, Specify type and origin at ______________ | 27.0, 209.89, 357.92, 220.99 |
| 16 | □  URGENT  Result via Tel. / WhatsApp Text / Email: | 387.43, 208.39, 583.79, 222.14 |
| 17 | Collection Date:   dd    /   mm   /   yyyy         Time:          :           am / pm         Fasting:  Yes /  No | 27.0, 227.88, 343.4, 238.19 |
| 18 | Blood: □ EDTA (Purple)    □ Plain (Yellow)    □ Fluoride (Grey)   □ Citrate (Blue)    □ Other:  ____________________ | 27.0, 243.6, 439.28, 253.91 |
| 19 | □ Urine   □ Faeces   □ Sputum   □ Special Collection Kit: ___________________ □ Smear: ____________________ | 27.0, 257.31, 433.64, 267.62 |
| 20 | □ Swab(*) : _________________________  □ Aspirate/ Fluid: _________________ □ Other: ____________________ | 27.0, 270.99, 447.55, 281.3 |
| 21 | 2nd Copy: □ Clinic  □ Ward  □ Patient | 450.55, 244.32, 587.77, 254.63 |
| 22 | Bill to:  □ Credit Account | 450.55, 257.91, 536.27, 268.22 |
| 23 | □ Cash Clinic / Patient RM __________ | 450.55, 271.59, 586.81, 281.9 |
| 24 | TEST REQUESTED –  √  Tick at the □ box and/or           Circle on the Code or Write the Code & Test Name clearly in column | 27.0, 288.69, 452.48, 300.1 |
| 25 | General Profiles | 26.4, 305.67, 85.12, 315.98 |
| 26 | Commonly Used Profiles | 272.81, 305.67, 362.24, 315.98 |
| 27 | □ GE ~  3 /  A /  B /  F /  MF /  MM /  72 /  75F / 75M | 26.4, 322.11, 203.1, 332.42 |
| 28 | □ Full Blood Count       FBC | 272.81, 322.11, 371.72, 332.42 |
| 29 | □ Antenatal Screen     AT~ | 381.91, 322.11, 478.12, 332.42 |
| 30 | □ Dengue   DEN - 1  / 2  / 3 | 491.62, 322.11, 587.65, 332.42 |
| 31 | □ GQY ~  3  /  5  /  8     □ GHY ~  3  /  8 | 26.4, 339.87, 169.59, 350.18 |
| 32 | □ FBC w Sepsis Index FBCS | 272.81, 339.87, 374.12, 350.18 |
| 33 | B  /  C  /  D  /  E  /  F  /  G  / J | 381.91, 339.87, 478.79, 350.18 |
| 34 | □ Sexually Transmit   STD~ | 491.62, 339.87, 588.61, 350.18 |
| 35 | □ Other : | 26.4, 357.03, 64.09, 367.34 |
| 36 | □ FBC w CRP              FBCC | 272.81, 357.87, 374.48, 368.18 |
| 37 | □ Fertility Hor. Male      IFM | 381.91, 357.87, 477.95, 368.18 |
| 38 | A  /  B  /  C  /   D  /  E   /  G | 491.62, 357.75, 582.35, 368.06 |
| 39 | Optional Tag-On for GQY 3 / 5 / 8 & GHY 3 / 8: | 26.4, 375.75, 187.71, 386.06 |
| 40 | □ FB Picture w ESR     FBP | 272.81, 375.87, 369.56, 386.18 |
| 41 | □ Female IFF~ A /  B /  C / D | 381.91, 375.87, 482.27, 386.18 |
| 42 | □ STD PCR Tests       STP ~ | 491.62, 375.87, 592.33, 386.18 |
| 43 | □ UMAL   □ TSH     □ FT4        □ HBS | 26.4, 393.51, 186.51, 403.82 |
| 44 | □ HAV     □ HIV    □ Anaemia    AE~ A  /  B  /  C □ Menstrual Cycle        MCS | 195.89, 393.51, 482.87, 403.82 |
| 45 | A   /   B   /   C   /   D   /   E | 491.62, 393.51, 578.63, 403.82 |
| 46 | □TPAB1   □ IRST     □ AFP | 26.4, 410.67, 136.95, 421.82 |
| 47 | □ CEA | 151.34, 411.51, 185.79, 421.82 |
| 48 | □ PSA | 195.17, 411.51, 231.3, 421.82 |
| 49 | □ 125    □ Thalassaemia  THL~ A /  B | 238.85, 411.39, 374.36, 421.82 |
| 50 | □ Menopause MEH - A /  B | 381.91, 411.51, 480.83, 421.82 |
| 51 | □ C & S Stool            CSTO | 491.62, 411.51, 592.09, 421.82 |
| 52 | □ ABSI      □ RFLD   □ RFSI      □ VDRF | 26.4, 428.81, 197.22, 440.08 |
| 53 | □ General Chemistry    GBS | 272.81, 429.53, 371.24, 439.84 |
| 54 | □ Rejuvena. AGECR - F /  M | 381.91, 429.77, 484.07, 440.08 |
| 55 | □ C & S Swab (*)      CSWA | 491.62, 429.77, 588.85, 440.08 |
| 56 | for GQY5/8 □ FT3 | 26.4, 447.29, 94.84, 457.96 |
| 57 | □ HPYG    □ A1C | 108.14, 447.65, 185.67, 457.96 |
| 58 | □ APOP    □ HCY  □ Lipids Profile              LIP | 195.89, 447.65, 368.0, 457.96 |
| 59 | □ Liver Function Tests   LFT | 381.91, 447.65, 482.87, 457.96 |
| 60 | □ C & S Urine           CURI | 491.62, 447.65, 584.27, 457.96 |
| 61 | for GQY/H8 □ 153     □ 199         □ EBVA | 26.4, 465.05, 186.87, 475.72 |
| 62 | □ Atherogenic Risk       ATR~ □ Hep ABC Screen     HABC | 272.81, 465.29, 484.07, 475.72 |
| 63 | □ Arthritis Studies     ART | 491.62, 465.41, 581.39, 475.72 |
| 64 | Other Tag-On: | 26.4, 483.17, 83.68, 493.48 |
| 65 | A   /  B   /  C   /  D   /  E   /  F | 272.81, 483.17, 368.48, 493.48 |
| 66 | □ Hep B Screen Ag&Ab HBS | 381.91, 483.17, 483.23, 493.48 |
| 67 | □ Arthritis Screen      ARSC | 491.62, 483.17, 588.01, 493.48 |
| 68 | □ Cardiac Markers A   CDMA □ Hep B Treatment       HBT | 272.81, 500.93, 480.35, 511.24 |
| 69 | □ Allergen 64 items   AE64 | 491.62, 500.93, 590.05, 511.24 |
| 70 | □ Diabetes Dia. DD~ A / B / C □ Hep Immuno Status   HIS | 272.81, 518.69, 481.24, 529.0 |
| 71 | □ Allergen 107 items AE107 | 491.62, 518.69, 592.5, 529.0 |
| 72 | Other Single / Profile Test’s Code & Name: | 26.4, 536.33, 177.27, 546.64 |
| 73 | □ Diabetes Care Profile  DCP □ Renal Function Tests  RFT | 272.81, 536.45, 483.23, 546.76 |
| 74 | □ Food Hypersen. IgG AG90 | 491.62, 536.45, 592.09, 546.76 |
| 75 | □ Dyspepsia Studies   DYSP | 273.41, 554.21, 373.88, 564.52 |
| 76 | □ Renal Funct. Studies  RFS □ Foreign Worker FW~M3/ F3 | 381.91, 554.21, 595.57, 564.52 |
| 77 | □ Thyroid Function TF~ A / B □ Dialysis  DIM~ 1  / 2  / 3 / 4 | 272.81, 571.97, 482.75, 582.28 |
| 78 | □ HPV Screen            HPVS | 490.9, 571.97, 589.33, 582.28 |
| 79 | □ Amenorrhoea  AME~ A / B | 272.81, 589.73, 373.16, 600.04 |
| 80 | □ Dialysis Virology      DIVA | 381.19, 589.73, 477.95, 600.04 |
| 81 | □ HPV Genotype        HPVD | 490.9, 589.73, 590.17, 600.04 |
| 82 | Histology & Cytology Cytology (Gynaecology): □ PAP Smear  PAP       □ Liquid PAP  PALP        □ Cervical Cancer A  CXC         □ Cervical Cancer B  CXCQ | 26.4, 606.8, 574.07, 617.11 |
| 83 | Site: | 26.4, 622.45, 42.39, 631.67 |
| 84 | □ Cervix | 26.4, 634.21, 62.19, 643.43 |
| 85 | □ Endocervix | 26.4, 646.57, 70.5, 655.79 |
| 86 | □ Vault | 26.4, 658.93, 52.95, 668.15 |
| 87 | □ Post Fornix | 90.62, 623.05, 135.41, 632.27 |
| 88 | □ Lat. Vag. Wall | 90.62, 635.41, 143.09, 644.63 |
| 89 | □ Others: | 90.62, 647.77, 123.77, 656.99 |
| 90 | Clinical: | 175.1, 623.05, 202.52, 632.27 |
| 91 | □ Normal | 175.1, 634.81, 207.92, 644.03 |
| 92 | □ Erosion | 175.1, 647.17, 209.0, 656.39 |
| 93 | □ Discharge | 175.1, 659.53, 216.32, 668.75 |
| 94 | □ Cervicitis | 244.01, 623.05, 288.47, 632.27 |
| 95 | □ Polyp | 244.01, 635.41, 272.12, 644.63 |
| 96 | □ Malignant | 244.01, 647.77, 284.12, 656.99 |
| 97 | □ Cautery | 244.01, 660.13, 278.6, 669.35 |
| 98 | Indication: | 308.21, 622.45, 345.1, 631.67 |
| 99 | □ Routine | 308.21, 634.21, 342.46, 643.43 |
| 100 | □ Pregnant | 308.21, 646.57, 346.54, 655.79 |
| 101 | □ Postnatal | 308.21, 658.93, 347.26, 668.15 |
| 102 | □ Post-irradiation | 386.83, 623.05, 442.66, 632.27 |
| 103 | □ Menopausal | 386.83, 635.41, 434.26, 644.63 |
| 104 | □ I.U.C.D. present | 386.83, 647.77, 445.54, 656.99 |
| 105 | □ H.R.T. | 386.83, 660.13, 419.26, 669.35 |
| 106 | □ L.M.P.:  dd    /   mm  /    yyyy | 475.66, 623.05, 570.49, 632.27 |
| 107 | □ Last PAP:  dd    /   mm  /    yyyy | 475.66, 635.41, 578.89, 644.63 |
| 108 | Other: | 475.66, 647.17, 497.53, 656.39 |
| 109 | □ Histology         □ Cytology (Non-Gynae)        Special Stains:                                                                                                  Specify Test Code : | 26.4, 675.92, 577.55, 686.23 |
| 110 | Specimen Type & Site: | 26.4, 691.93, 96.78, 701.14 |
| 111 | Clinical History / Indication / Drug Therapy: | 26.4, 718.69, 164.69, 727.9 |
| 112 | Lab Office Use | 386.83, 719.41, 436.42, 728.62 |
| 113 | Date & Time: | 386.83, 735.01, 426.94, 744.22 |
| 114 | Remarks: | 386.83, 747.13, 418.54, 756.34 |
| 115 | Registered by: | 386.83, 759.37, 431.02, 768.58 |
| 116 | While copy: Lab’s copy | 22.68, 775.05, 85.69, 781.74 |
| 117 | Pink Copy: Client’s copy | 99.26, 772.2, 441.77, 783.24 |
| 118 | FR-PE04 Rev 05  Effective: Jan 2025 | 447.79, 775.05, 551.49, 781.74 |
| 119 | RESERVED FOR | 483.34, 29.28, 552.8, 40.32 |
| 120 | BARCODE LABEL | 480.34, 42.72, 555.92, 53.76 |
| 121 | Gnosis Laboratories Malaysia | 190.34, 5.16, 360.31, 19.22 |
| 122 | HQ | 190.34, 19.11, 209.24, 28.33 |
| 123 | 1-1 & 1-2, Jalan USJ 21/11, 47630 Subang Jaya, Selangor, Malaysia. | 215.93, 19.11, 419.86, 28.33 |
| 124 | Tel: 03-5885 8501 /8502 /8503 Fax: 03-5885 8510 www.gnosis-healthcare.com | 190.34, 28.23, 427.3, 37.45 |
| 125 | Penang : 04-6428 771 | 190.34, 37.47, 260.24, 46.69 |
| 126 | S’ban : 06-6316788 | 266.93, 37.47, 336.7, 46.69 |
| 127 | KK | 351.91, 37.47, 370.78, 46.69 |
| 128 | : 088-212 525 | 377.35, 37.47, 421.54, 46.69 |
| 129 | Kulim : 04-4902 315 | 190.34, 46.59, 260.24, 55.81 |
| 130 | Melaka : 06-2811 288 | 266.93, 46.59, 336.7, 55.81 |
| 131 | Bintulu : 086-317 400 | 351.91, 46.59, 421.78, 55.81 |
| 132 | Ipoh | 190.34, 55.83, 209.24, 65.05 |
| 133 | : 05-5475 663 | 215.93, 55.83, 260.24, 65.05 |
| 134 | JB | 266.93, 55.83, 277.16, 65.05 |
| 135 | : 07-2445 177 | 292.37, 55.83, 336.7, 65.05 |
| 136 | Sibu | 351.91, 55.83, 370.78, 65.05 |
| 137 | : 084-332 600 | 377.35, 55.83, 419.62, 65.05 |
| 138 | Klang : 03-3311 5817 Kuantan: 011-1653 7500 | 190.34, 64.2, 345.22, 75.24 |
| 139 | Kuching: 082-245 996 | 351.91, 64.95, 421.78, 74.17 |
| 140 | Miri | 351.91, 74.19, 370.78, 83.41 |
| 141 | : 085-439 068 | 377.35, 74.19, 419.62, 83.41 |

## Unresolved policy inventory

| Decision | What remains unresolved; preview behavior |
| --- | --- |
| BR01 / BR02 | Package-to-code mappings and tag-on entitlement. Printed codes/options are independent visual controls only. |
| BR03 / BR04 / BR05 | Specimen, site/origin/count SOP, collection time/timezone and fasting. Format checks only; no mandatory specimens or automatic dates. |
| BR06 / BR07 | Verified patient identity, DOB/age consistency and representation. No NRIC algorithm, derived age or health-to-form mapping. |
| BR08 / BR09 | Practitioner authority, signatures/stamps and clinic code provenance. Synthetic notation only. |
| BR10 / BR11 | Urgency, communications, recipients/consent and copy distribution. No notifications, delivery or recipient inference. |
| BR12 | Billing source/payer/account. Numeric-format preview only; no financial transaction or price calculation. |
| BR13 / BR14 | Clinical history/therapy, gynae/histology scope, conditional selection/dependency rules and laboratory-only permissions. Independent synthetic fields; no diagnoses or clinical requiredness. |
| BR15 | Requiredness, clinical ranges, field lengths and unknown semantics. No mandatory fields. 1,000-character software ceiling and measured print-area bounds are technical safeguards, not approved clinical limits. |
| BR16 / BR17 | Corrections, immutable snapshots, audit, review proof, sessions, signing and concurrency. No persistence, submission or audit claim. |
| BR18 | Layout acceptance, source spelling ambiguities, long-name/overflow handling, copy color and reprint. Source facsimile plus measured overlays; overflow blocks; no physical-print or lab acceptance claim. |
| BR19 / BR20 | Staff action permissions and multi-item lifecycle. Preview has no actor, appointment association, entitlements or merged purchased items. |

All BR01-BR20 remain pending. A completed preview is not a clinical requisition and never enables finalization/submission.
