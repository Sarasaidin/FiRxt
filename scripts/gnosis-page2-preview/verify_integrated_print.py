"""Verify integrated browser draft output using only synthetic intercepted data."""
import hashlib
import json
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "test-results/phase4-tools"))
import pymupdf

inventory = json.loads((ROOT / "src/lib/gnosis-page2-inventory.json").read_text(encoding="utf-8"))
assert hashlib.sha256((ROOT / inventory["source"]).read_bytes()).hexdigest() == inventory["sha256"]
folder = ROOT / "test-results/page2-integrated"
doc = pymupdf.open(folder / "combined-draft.pdf")
assert len(doc) == 2
for i, page in enumerate(doc):
    assert tuple(page.rect) == (0, 0, 612, 792) and page.rotation == 0
    assert "DRAFT" in page.get_text()
    page.get_pixmap(matrix=pymupdf.Matrix(2, 2), alpha=False).save(folder / f"rendered-{i+1}.png")
assert "Patient Health" in doc[0].get_text()
assert "SYNTHETIC INTEGRATION TEST" in doc[0].get_text()
assert "22.86" in doc[0].get_text()
assert "REVISED" in doc[1].get_text()
assert "UNSAVED" not in doc[1].get_text()
reference = pymupdf.open(ROOT / inventory["source"])[0].get_pixmap(matrix=pymupdf.Matrix(2, 2), alpha=False)
actual = doc[1].get_pixmap(matrix=pymupdf.Matrix(2, 2), alpha=False)
assert (actual.width, actual.height) == (reference.width, reference.height)
width, height = actual.width, actual.height
mask = bytearray(width * height)
for x, y, w, h in [f["rect"] for f in inventory["fields"]] + [[0, 0, 612, 7], [0, 784, 612, 8]]:
    left, right = max(0, int(x*2)-3), min(width, int((x+w)*2)+4)
    for row in range(max(0, int(y*2)-3), min(height, int((y+h)*2)+4)):
        mask[row*width+left:row*width+right] = b"\1"*(right-left)
a, b = actual.samples, reference.samples
checked = changed = total = 0
for n, hidden in enumerate(mask):
    if hidden:
        continue
    delta = max(abs(a[n*3+c]-b[n*3+c]) for c in range(3))
    checked += 1
    total += delta
    changed += delta > 40
result = dict(pages=2, sourceHashUnchanged=True, meanPixelDelta=total/checked, largePixelDifferenceFraction=changed/checked)
assert result["meanPixelDelta"] < 8 and result["largePixelDifferenceFraction"] < .04, result
(folder / "pdf-verification.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
print(json.dumps(result))
