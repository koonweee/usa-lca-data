-- AlterTable
ALTER TABLE "LCADisclosure" ADD COLUMN     "amendedPetition" INTEGER,
ADD COLUMN     "changeEmployer" INTEGER,
ADD COLUMN     "changePreviousEmployment" INTEGER,
ADD COLUMN     "continuedEmployment" INTEGER,
ADD COLUMN     "newConcurrentEmployment" INTEGER,
ADD COLUMN     "newEmployment" INTEGER,
ADD COLUMN     "offeredFrom" DECIMAL(18,4),
ADD COLUMN     "offeredTo" DECIMAL(18,4),
ADD COLUMN     "originalCertDate" DATE,
ADD COLUMN     "prevailingAmount" DECIMAL(18,4),
ADD COLUMN     "qualityFlags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "releaseId" UUID,
ADD COLUMN     "sourceRow" INTEGER,
ADD COLUMN     "totalPositions" INTEGER,
ALTER COLUMN "fullTimePosition" DROP NOT NULL,
ALTER COLUMN "decisionDate" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Organization" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "domain" TEXT,
    "logoKey" TEXT,
    "careersUrl" TEXT,
    "sourceUrl" TEXT,
    "verifiedAt" TIMESTAMP(3),

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployerOrganization" (
    "id" UUID NOT NULL,
    "employerUuid" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "evidence" TEXT NOT NULL,
    "reviewer" TEXT,
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validTo" TIMESTAMP(3),

    CONSTRAINT "EmployerOrganization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DisclosureRelease" (
    "id" UUID NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "quarter" INTEGER NOT NULL,
    "checksum" TEXT NOT NULL,
    "parser" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "runId" TEXT NOT NULL,
    "visaCounts" JSONB NOT NULL,

    CONSTRAINT "DisclosureRelease_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseObservation" (
    "releaseId" UUID NOT NULL,
    "caseNumber" TEXT NOT NULL,
    "sourceRow" INTEGER NOT NULL,
    "source" JSONB NOT NULL,
    "outcome" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,

    CONSTRAINT "CaseObservation_pkey" PRIMARY KEY ("releaseId","caseNumber","sourceRow")
);

-- CreateIndex
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");

-- CreateIndex
CREATE INDEX "EmployerOrganization_organizationId_idx" ON "EmployerOrganization"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "DisclosureRelease_fiscalYear_quarter_checksum_parser_key" ON "DisclosureRelease"("fiscalYear", "quarter", "checksum", "parser");

-- CreateIndex
CREATE INDEX "CaseObservation_caseNumber_idx" ON "CaseObservation"("caseNumber");

-- AddForeignKey
ALTER TABLE "LCADisclosure" ADD CONSTRAINT "LCADisclosure_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "DisclosureRelease"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployerOrganization" ADD CONSTRAINT "EmployerOrganization_employerUuid_fkey" FOREIGN KEY ("employerUuid") REFERENCES "Employer"("uuid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployerOrganization" ADD CONSTRAINT "EmployerOrganization_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseObservation" ADD CONSTRAINT "CaseObservation_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "DisclosureRelease"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "EmployerOrganization_active" ON "EmployerOrganization" ("employerUuid") WHERE "validTo" IS NULL;
ALTER TABLE "DisclosureRelease" ADD CONSTRAINT "release_quarter" CHECK (quarter BETWEEN 1 AND 4);
ALTER TABLE "Organization" ADD CONSTRAINT "asset_basename" CHECK ("logoKey" ~ '^[a-z0-9_-]+$');
ALTER TABLE "Organization" ADD CONSTRAINT "careers_https" CHECK ("careersUrl" LIKE 'https://%');
