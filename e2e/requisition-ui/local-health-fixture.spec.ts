import { test,expect } from "@playwright/test";
import { HEALTH_FIXTURE as F } from "../../src/lib/local-health-fixture";
test("non-booking fixture uses HealthForm only and never requests laboratory APIs",async({page})=>{
  const unexpected:string[]=[]; const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  const appointment={id:F.visit,visitNumber:F.number,status:"REGISTERED",localFixture:true,
    order:{user:{name:F.name,nric:null},visitAt:"2026-12-20T02:00:00.000Z",paymentStatus:"PENDING",items:[]}};
  let health:Record<string,unknown>={};let revision:string|null=null;
  await page.route("**/*",async route=>{
    const req=route.request();const url=new URL(req.url());
    if(url.origin!=="http://127.0.0.1:3197"){unexpected.push(url.origin);return route.abort();}
    if(!url.pathname.startsWith("/api/"))return route.continue();
    const json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
    if(url.pathname==="/api/clinic/appointments")return json({appointments:[appointment],hasMore:false});
    if(url.pathname===`/api/clinic/appointments/${F.visit}`){
      if(req.method()==="PATCH"){
        const body=req.postDataJSON();expect(body.expectedRevision).toBe(revision);
        health={...health,...body.data};revision="2026-12-16T00:00:00.001Z";
      }
      return json({appointment,health,healthRevision:revision});
    }
    unexpected.push(url.pathname);return route.abort();
  });
  await page.goto("/partner-dashboard");
  await expect(page.getByRole("link",{name:F.name})).toBeVisible();
  await page.getByRole("link",{name:F.name}).click();
  await expect(page.getByRole("alert")).toContainText("NO LAB ENTITLEMENT");
  await expect(page.getByText("Not applicable — non-booking test")).toBeVisible();
  await expect(page.getByText(F.packageName)).toHaveCount(0);
  await expect(page.getByRole("navigation",{name:"Appointment pages"})).toHaveCount(0);
  await expect(page.getByRole("button",{name:/Create draft|Review both|Finalize|Print/})).toHaveCount(0);
  const template=page.getByRole("link",{name:"View blank Gnosis FR-PE04 template \u2014 reference only"});
  await expect(template).toHaveAttribute("href","/templates/gnosis/FR-PE04-Rev05.pdf");
  await expect(template).toHaveAttribute("target","_blank");
  await expect(template).toHaveAttribute("rel","noopener noreferrer");
  await expect(page.getByText("Opens the blank PDF in a new tab. Opening it does not create a requisition or transfer patient information.")).toBeVisible();
  const saved=page.getByRole("status").filter({hasText:"Health information saved. This non-booking test fixture cannot create a laboratory requisition."});
  await expect(saved).toHaveCount(0);
  await page.locator("#health-weight").fill("70");await page.locator("#health-height").fill("175");
  await page.getByRole("button",{name:/Save health/i}).click();
  await expect.poll(()=>health.weight).toBe(70);
  await expect(saved).toBeVisible();
  await page.reload();await expect(page.locator("#health-weight")).toHaveValue("70");
  await expect(saved).toHaveCount(0);
  expect(unexpected).toEqual([]);expect(errors).toEqual([]);
});
