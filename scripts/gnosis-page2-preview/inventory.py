"""Offline transcription of the pinned source. No application/database imports."""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'test-results/phase4-tools'))
import pymupdf

SOURCE = ROOT / 'public/templates/gnosis/FR-PE04-Rev05.pdf'
SHA = 'bceb1d57c19f159cddbcd98b11e5dadc4d76bda9a408e210d607da43d9586923'
assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SHA
doc = pymupdf.open(SOURCE)
assert len(doc) == 1 and tuple(doc[0].rect) == (0, 0, 612, 792)
page = doc[0]
assert not list(page.widgets())
sections = [
 ('header', 'Gnosis Laboratories Malaysia', ['BR09','BR18']),
 ('patient', 'Patient Information', ['BR06','BR07','BR15']),
 ('doctor', 'Doctor’s Name, Signature & Clinic’s Code & Stamp', ['BR08','BR09']),
 ('specimen', 'Specimen Note', ['BR03','BR04','BR05','BR10']),
 ('billing', '2nd Copy / Bill to', ['BR11','BR12']),
 ('general', 'General Profiles', ['BR01','BR02','BR14']),
 ('tag', 'Optional Tag-On for GQY 3 / 5 / 8 & GHY 3 / 8:', ['BR01','BR02','BR14']),
 ('otherTests', 'Other Single / Profile Test?s Code & Name:', ['BR01','BR14']),
 ('common', 'Commonly Used Profiles', ['BR01','BR14']),
 ('gyn', 'Histology & Cytology / Cytology (Gynaecology):', ['BR03','BR13','BR14']),
 ('site', 'Site:', ['BR03','BR14']),
 ('clinical', 'Clinical:', ['BR13','BR14']),
 ('indication', 'Indication:', ['BR13','BR14']),
 ('histology', 'Histology / Cytology (Non-Gynae)', ['BR03','BR13','BR14']),
 ('history', 'Clinical History / Indication / Drug Therapy:', ['BR13']),
 ('office', 'Lab Office Use', ['BR14','BR19']),
]
fields = []
def add(key, label, section, kind, rect, **extra):
    fields.append(dict(id=key, label=label, section=section, kind=kind,
                       rect=rect, page=1, **extra))

# Writable blank regions, measured in PDF points. No source label is overwritten.
texts = [
 ('barcode','RESERVED FOR BARCODE LABEL','header','text',[465,56,103,14]),
 ('patientName','Patient’s Name (Block Letter):','patient','text',[27,126,353,30]),
 ('identity','IC / Passport No.:','patient','text',[126,160,252,11]),
 ('reference','Your Reference:','patient','text',[126,176,252,11]),
 ('dob','DoB:','patient','date',[51,192,110,11]),
 ('age','Age:','patient','integer',[188,192,36,11]),
 ('ethnic','Ethnic:','patient','text',[332,192,48,11]),
 ('clinicCode','Clinic Code:','doctor','text',[433,115,71,13]),
 ('doctorNotation','Doctor’s Name, Signature & Clinic’s Code & Stamp','doctor','area',[389,134,201,66]),
 ('urgentContact','Result via Tel. / WhatsApp Text / Email:','specimen','text',[389,229,201,10]),
 ('collectionDate','Collection Date:','specimen','date',[80,230,87,10]),
 ('collectionTime','Time:','specimen','time',[190,230,40,10]),
 ('bloodOther','Blood: Other:','specimen','text',[348,246,81,9]),
 ('kitType','Special Collection Kit:','specimen','text',[232,260,76,9]),
 ('smearType','Smear:','specimen','text',[348,260,81,9]),
 ('swabType','Swab(*) :','specimen','text',[71,274,103,9]),
 ('fluidType','Aspirate/ Fluid:','specimen','text',[240,274,68,9]),
 ('specimenOther','Other:','specimen','text',[344,274,84,9]),
 ('cashAmount','Cash Clinic / Patient RM','billing','amount',[545,274,39,9]),
 ('generalOther','Other :','general','text',[65,358,200,12]),
 ('otherTagOn','Other Tag-On:','tag','area',[27,498,239,32]),
 ('otherTests','Other Single / Profile Test’s Code & Name:','otherTests','area',[27,552,239,49]),
 ('siteOther','Others:','site','text',[127,650,42,9]),
 ('lmp','L.M.P.:','indication','date',[510,625,82,9]),
 ('lastPap','Last PAP:','indication','date',[518,637,74,9]),
 ('gynOther','Other:','indication','area',[478,657,113,13]),
 ('specialStains','Special Stains:','histology','text',[252,678,191,10]),
 ('testCode','Specify Test Code :','histology','text',[516,678,74,10]),
 ('specimenSite','Specimen Type & Site:','histology','area',[27,704,565,11]),
 ('history','Clinical History / Indication / Drug Therapy:','history','area',[27,735,352,36]),
 ('officeDateTime','Date & Time:','office','text',[435,736,156,10]),
 ('officeRemarks','Remarks:','office','text',[420,748,171,10]),
 ('registeredBy','Registered by:','office','text',[439,760,152,10]),
]
for row in texts:
    add(*row)

source_lines = []
box_count = 0
instruction_boxes = []
for b in page.get_text('rawdict')['blocks']:
    for line in b.get('lines', []):
        chars = [c for s in line['spans'] for c in s['chars']]
        text = ''.join(c['c'] for c in chars).strip()
        if text:
            source_lines.append(dict(text=text, rect=[round(v,2) for v in line['bbox']]))
        for i, c in enumerate(chars):
            if ord(c['c']) != 9633:
                continue
            box_count += 1
            x,y,x1,y1 = c['bbox']
            if (180<x<190 and 210<y<215) or (150<x<160 and 288<y<294):
                instruction_boxes.append([x,y]); continue
            label = ''.join(v['c'] for v in chars[i+1:]).split(chr(9633))[0].strip()
            label = re.sub(r'\s+', ' ', re.sub(r'_{2,}', '', label)).strip()
            if label.startswith('Cytology (Non-Gynae)'):
                label = 'Cytology (Non-Gynae)'
            if label.startswith('URGENT'): label = 'URGENT'
            if y < 285:
                section = 'billing' if x>445 else 'specimen'
            elif y < 604:
                section = ('general' if y<370 else 'tag') if x<270 else 'common'
            elif y < 619: section = 'gyn'
            elif y < 673: section = 'site' if x<170 else 'clinical' if x<300 else 'indication'
            else: section = 'histology'
            kind = 'specimen' if section=='specimen' and 240<y<280 else 'mark'
            add(f'box{box_count:03}',label,section,kind,[round(x,2),round(y,2),9,9])

# Printed circled options. These are independent visual selections, not inferred
# catalogue mappings or approved mutually-exclusive/conditional clinical rules.
variant_regions = [
 ('gender','Gender:','patient',[263,189,292,204],['M','F']),
 ('period','am / pm','specimen',[230,227,265,241],['am','pm']),
 ('fasting','Fasting: Yes / No','specimen',[306,227,345,241],['Yes','No']),
 ('ge','GE ~','general',[58,321,202,334],['3','A','B','F','MF','MM','72','75F','75M']),
 ('gqy','GQY ~','general',[63,339,100,352],['3','5','8']),
 ('ghy','GHY ~','general',[144,339,167,352],['3','8']),
 ('at','Antenatal Screen AT~','common',[380,339,480,352],['B','C','D','E','F','G','J']),
 ('den','Dengue DEN -','common',[555,321,589,334],['1','2','3']),
 ('std','Sexually Transmit STD~','common',[491,356,587,369],['A','B','C','D','E','G']),
 ('iff','Female IFF~','common',[435,374,484,388],['A','B','C','D']),
 ('stp','STD PCR Tests STP ~','common',[491,392,582,405],['A','B','C','D','E']),
 ('ae','Anaemia AE~','common',[335,392,375,406],['A','B','C']),
 ('thl','Thalassaemia THL~','common',[350,410,375,424],['A','B']),
 ('meh','Menopause MEH -','common',[450,410,484,424],['A','B']),
 ('agecr','Rejuvena. AGECR -','common',[459,428,486,442],['F','M']),
 ('atr','Atherogenic Risk ATR~','common',[272,481,374,496],['A','B','C','D','E','F']),
 ('dd','Diabetes Dia. DD~','common',[346,517,376,531],['A','B','C']),
 ('tf','Thyroid Function TF~','common',[350,570,376,584],['A','B']),
 ('ame','Amenorrhoea AME~','common',[350,588,376,602],['A','B']),
 ('dim','Dialysis DIM~','common',[437,570,486,584],['1','2','3','4']),
 ('fw','Foreign Worker FW~','common',[568,553,598,567],['M3','F3']),
]
# Use raw characters, including options which the PDF stores joined to '~' or '/'.
for key,label,section,region,options in variant_regions:
    chars=[]
    for b in page.get_text('rawdict')['blocks']:
        for l in b.get('lines',[]):
            for s in l['spans']:
                for c in s['chars']:
                    x,y,x1,y1=c['bbox']
                    if region[0]<=x and x1<=region[2]+1 and region[1]<=y<region[3]: chars.append(c)
    text=''.join(c['c'] for c in chars)
    for option in options:
        match=re.search(r'(?<![A-Za-z0-9])'+re.escape(option)+r'(?![A-Za-z0-9])',text)
        assert match, (key,option,text)
        selected=chars[match.start():match.end()]
        x=min(c['bbox'][0] for c in selected); y=min(c['bbox'][1] for c in selected)
        x1=max(c['bbox'][2] for c in selected); y1=max(c['bbox'][3] for c in selected)
        add(f'{key}_{option}',f'{label} {option}',section,'circle',[round(x-1,2),round(y-1,2),round(x1-x+2,2),round(y1-y+2,2)])

order={section[0]:i for i,section in enumerate(sections)}
fields.sort(key=lambda f:(order[f['section']],round(f['rect'][1]/4),f['rect'][0]))
inventory=dict(source='public/templates/gnosis/FR-PE04-Rev05.pdf',sha256=SHA,pages=1,
    width=612,height=792,widgets=0,printedBoxes=box_count,instructionBoxes=instruction_boxes,
    sections=[dict(id=k,label=l,br=br) for k,l,br in sections],fields=fields,sourceLines=source_lines,
    declarations='No consent/declaration paragraph is printed. Practitioner signature/stamp area is accounted for; no consent or signing authority is inferred.')
destination=ROOT/'src/lib/gnosis-page2-inventory.json'
destination.write_text(json.dumps(inventory,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
assets=ROOT/'e2e/gnosis-preview'; assets.mkdir(exist_ok=True)
page.get_pixmap(matrix=pymupdf.Matrix(2,2)).save(assets/'template.png')
print(json.dumps(dict(fields=len(fields),boxes=box_count,instructionBoxes=len(instruction_boxes),sourceLines=len(source_lines))))
