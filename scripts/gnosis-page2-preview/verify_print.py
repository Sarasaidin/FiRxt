"""Verify browser-produced synthetic PDFs; never edits the official template."""
import hashlib
import json
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'test-results/phase4-tools'))
import pymupdf

inventory = json.loads((ROOT / 'src/lib/gnosis-page2-inventory.json').read_text(encoding='utf-8'))
source = ROOT / inventory['source']
assert hashlib.sha256(source.read_bytes()).hexdigest() == inventory['sha256']
source_page = pymupdf.open(source)[0]
reference = source_page.get_pixmap(matrix=pymupdf.Matrix(2, 2), alpha=False)
# Text regions must not obscure official words. Dates/times deliberately replace
# their printed format placeholders; marks/circles target the printed symbols.
for field in inventory['fields']:
    if field['kind'] in ('mark','circle','specimen','date','time'):
        continue
    x,y,w,h=field['rect']; area=pymupdf.Rect(x,y,x+w,y+h)
    for a,b,c,d,text,*_ in source_page.get_text('words'):
        if not text.strip('_'):
            continue
        overlap=area & pymupdf.Rect(a,b,c,d)
        assert not (overlap.width>0.5 and overlap.height>1),(field['id'],'source label overlap')
results=[]
for filename in ('combined-synthetic.pdf', 'all-controls-synthetic.pdf', 'blank-synthetic.pdf'):
    document=pymupdf.open(ROOT/'test-results/phase9b'/filename)
    assert len(document)==2, (filename,len(document))
    for i,page in enumerate(document):
        assert tuple(page.rect)==(0,0,612,792) and page.rotation==0
        assert 'NOT FOR CLINICAL USE' in page.get_text()
        page.get_pixmap(matrix=pymupdf.Matrix(2,2)).save(ROOT/'test-results/phase9b'/f'{filename[:-4]}-{i+1}.png')
    assert 'Patient Health' in document[0].get_text()
    if filename != 'blank-synthetic.pdf':
        assert 'TEST' in document[1].get_text()
    actual=document[1].get_pixmap(matrix=pymupdf.Matrix(2,2),alpha=False)
    assert (actual.width,actual.height)==(reference.width,reference.height)
    # Compare every source pixel outside the explicitly inventoried entry areas
    # and the added top/bottom test warning. PDF rasterization may antialias.
    width,height=actual.width,actual.height
    mask=bytearray(width*height)
    regions=([] if filename == 'blank-synthetic.pdf' else [f['rect'] for f in inventory['fields']])+[[0,0,612,7],[0,784,612,8]]
    for x,y,w,h in regions:
        left=max(0,int(x*2)-3);right=min(width,int((x+w)*2)+4)
        for row in range(max(0,int(y*2)-3),min(height,int((y+h)*2)+4)):
            mask[row*width+left:row*width+right]=b'\1'*(right-left)
    a,b=actual.samples,reference.samples
    checked=changed=total=0
    for n,hidden in enumerate(mask):
        if hidden: continue
        delta=max(abs(a[n*3+c]-b[n*3+c]) for c in range(3))
        checked+=1;total+=delta;changed+=delta>40
    mean=total/checked;fraction=changed/checked
    assert mean<8 and fraction<0.04,(filename,mean,fraction)
    results.append(dict(file=filename,pages=2,meanPixelDelta=mean,largePixelDifferenceFraction=fraction,sourceHashUnchanged=True))
print(json.dumps(results))
(ROOT/'test-results/phase9b/print-verification.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
