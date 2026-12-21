import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { previewInventory as inventory } from "../../src/lib/gnosis-page2-preview";

test("every source control edits in isolation; invalid data and overflow block; two-page output",async({page})=>{
  const unexpected:string[]=[];const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>{const url=new URL(route.request().url());if(url.origin!=="http://127.0.0.1:3198"||url.pathname.startsWith("/api/")){unexpected.push(url.pathname);return route.abort();}return route.continue();});
  await page.goto("/");
  await expect(page.locator("[data-field]")).toHaveCount(inventory.fields.length);
  await expect(page.getByRole("button",{name:/Finalize|Submit requisition|Create draft/i})).toHaveCount(0);
  // Interact with every individual input, textarea, specimen tick button and variant.
  for(const f of inventory.fields){
    const input=page.locator(`#preview-${f.id}`);
    if(["mark","circle"].includes(f.kind)){await input.check();await expect(input).toBeChecked();await input.uncheck();await input.check();}
    else {const value=f.kind==="date"?"2000-02-29":f.kind==="time"?"10:00":f.kind==="integer"?"1":f.kind==="amount"?"1.25":f.kind==="specimen"?"2":"TEST";await input.fill(value);await expect(input).toHaveValue(value);if(f.kind==="specimen"){await page.locator(`[data-field="${f.id}"] button`).click();await expect(input).toHaveValue("X");}}
  }
  await page.getByRole("button",{name:"Validate synthetic draft"}).click();
  await expect(page.getByRole("status")).toContainText("checked in memory only");
  await page.getByRole("button",{name:"Preview combined two-page layout"}).click();
  await expect(page.locator(".paper")).toHaveCount(2);
  await expect(page.locator(".overlay")).toHaveCount(inventory.fields.length);
  await mkdir("test-results/phase9b",{recursive:true});
  await page.pdf({path:"test-results/phase9b/all-controls-synthetic.pdf",preferCSSPageSize:true,printBackground:true});
  await page.locator("#preview-dob").fill("2026-02-30");
  await page.getByRole("button",{name:"Preview combined two-page layout"}).click();
  await expect(page.locator('[data-field="dob"] [role="alert"]')).toBeVisible();
  await expect(page.locator(".print-layout")).toHaveCount(0);
  await page.getByRole("button",{name:"Load synthetic sample"}).click();
  await page.locator("#preview-history").fill("OVERFLOW ".repeat(100));
  await page.getByRole("button",{name:"Preview combined two-page layout"}).click();
  await expect(page.locator('[data-field="history"] [role="alert"]')).toContainText("exceeds");
  await page.getByRole("button",{name:"Load synthetic sample"}).click();
  await page.getByRole("button",{name:"Preview combined two-page layout"}).click();
  await expect(page.locator(".paper")).toHaveCount(2);
  await expect(page.getByRole("status")).toContainText("Two-page synthetic layout ready");
  const overflow=await page.locator(".overlay").evaluateAll(nodes=>nodes.some(n=>n.scrollWidth>n.clientWidth+1||n.scrollHeight>n.clientHeight+1));expect(overflow).toBe(false);
  await mkdir("test-results/phase9b",{recursive:true});
  await page.locator(".editor").screenshot({path:"test-results/phase9b/editable-page2.png"});
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:"test-results/phase9b/page2-overview.png"});
  await page.locator(".requisition-paper").screenshot({path:"test-results/phase9b/page2-layout.png"});
  await page.pdf({path:"test-results/phase9b/combined-synthetic.pdf",preferCSSPageSize:true,printBackground:true});
  // Edits invalidate the prepared layout; refresh discards the in-memory draft.
  await page.locator("#preview-reference").fill("CHANGED");await expect(page.locator(".print-layout")).toHaveCount(0);
  await page.reload();await expect(page.locator("#preview-patientName")).toHaveValue("");
  await page.getByRole("button",{name:"Load synthetic sample"}).click();page.once("dialog",d=>d.accept());await page.getByRole("button",{name:"Clear preview edits"}).click();await expect(page.locator("#preview-patientName")).toHaveValue("");
  expect(unexpected).toEqual([]);expect(errors).toEqual([]);
  expect(await page.evaluate(()=>({local:localStorage.length,session:sessionStorage.length}))).toEqual({local:0,session:0});
});

test("mobile editor is usable without horizontal page overflow",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto("/");
  await expect(page.locator("[data-field]")).toHaveCount(inventory.fields.length);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.locator("#preview-reference").fill("MOBILE TEST");await expect(page.locator("#preview-reference")).toHaveValue("MOBILE TEST");
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:"test-results/phase9b/mobile-page2.png"});
});

test("synthetic revisions survive reload, reject stale tabs and retain edits", async ({page, context}) => {
  await page.goto("/");
  await page.locator("#preview-reference").fill("SYNTHETIC REV ONE");
  // Keyboard navigation preserves values across sections and labels name every control.
  for (const f of inventory.fields) await expect(page.locator(`#preview-${f.id}`)).toHaveAccessibleName(f.label);
  await page.locator("#preview-reference").focus(); await page.keyboard.press("Tab");
  await expect(page.locator("#preview-dob")).toBeFocused();
  await expect(page.locator("#preview-reference")).toHaveValue("SYNTHETIC REV ONE");
  await page.getByRole("button",{name:"Save synthetic draft revision"}).click();
  await expect(page.getByRole("status")).toContainText("revision 1 saved");
  await page.reload(); page.on("dialog", d=>d.accept());
  await page.getByRole("button",{name:"Reopen latest synthetic draft"}).click();
  await expect(page.locator("#preview-reference")).toHaveValue("SYNTHETIC REV ONE");
  const other=await context.newPage(); await other.goto("/"); other.on("dialog",d=>d.accept());
  await other.getByRole("button",{name:"Reopen latest synthetic draft"}).click();
  await expect(other.getByRole("status")).toContainText("revision 1 reopened");
  await page.locator("#preview-reference").fill("SYNTHETIC REV TWO");
  await page.getByRole("button",{name:"Save synthetic draft revision"}).click();
  await expect(page.getByRole("status")).toContainText("revision 2 saved");
  await other.locator("#preview-reference").fill("STALE EDIT RETAINED");
  await other.getByRole("button",{name:"Save synthetic draft revision"}).click();
  await expect(other.getByRole("status")).toContainText("another tab");
  await expect(other.locator("#preview-reference")).toHaveValue("STALE EDIT RETAINED");
  await other.getByRole("button",{name:"Reopen latest synthetic draft"}).click();
  await expect(other.locator("#preview-reference")).toHaveValue("SYNTHETIC REV TWO");
  await other.getByRole("button",{name:"Preview combined two-page layout"}).click();
  await expect(other.locator('[data-print-field="reference"]')).toHaveText("SYNTHETIC REV TWO");
  await other.locator("#preview-dob").fill("2026-02-30");
  await other.getByRole("button",{name:"Save synthetic draft revision"}).click();
  await expect(other.locator("#preview-dob")).toHaveAttribute("aria-invalid","true");
  await expect(other.locator("#error-dob")).toContainText("real calendar date");
  // Inspect immutable history independently of the editor.
  const revisions=await page.evaluate(()=>new Promise<number[]>((resolve,reject)=>{const r=indexedDB.open("firxt-gnosis-synthetic-preview-v1",1);r.onsuccess=()=>{const db=r.result;const q=db.transaction("revisions").objectStore("revisions").getAll();q.onsuccess=()=>{resolve(q.result.map(x=>x.revision));db.close();};q.onerror=()=>reject();};}));
  expect(revisions).toEqual([1,2]);
});

test("blank optional draft prints two pages without inventing Page 2 values", async ({page}) => {
  await page.goto("/");
  await page.getByRole("button",{name:"Preview combined two-page layout"}).click();
  await expect(page.locator(".paper")).toHaveCount(2);
  await expect(page.locator(".overlay")).toHaveCount(0);
  await page.pdf({path:"test-results/phase9b/blank-synthetic.pdf",preferCSSPageSize:true,printBackground:true});
});
