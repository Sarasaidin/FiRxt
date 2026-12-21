CREATE TABLE "clinic_visit_health_records" (
  "visitId" TEXT NOT NULL,
  "data" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "clinic_visit_health_records_pkey" PRIMARY KEY ("visitId"),
  CONSTRAINT "clinic_visit_health_records_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "clinic_visits"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "clinic_visit_health_records_object" CHECK (jsonb_typeof("data") = 'object')
);
