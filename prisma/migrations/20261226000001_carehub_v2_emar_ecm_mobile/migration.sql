-- Phase 8: eMAR, Electronic Call Monitoring (GPS), Incident Body Maps & Mobile Auth

-- CreateEnum
CREATE TYPE "MedicationAdminStatus" AS ENUM ('GIVEN', 'REFUSED', 'OMITTED', 'NOT_AVAILABLE', 'SELF_ADMINISTERED', 'HOSPITAL');

-- AlterTable: clients (clinical safety & geolocation)
ALTER TABLE "clients"
  ADD COLUMN IF NOT EXISTS "latitude" DECIMAL(9,6),
  ADD COLUMN IF NOT EXISTS "longitude" DECIMAL(9,6),
  ADD COLUMN IF NOT EXISTS "allergies" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "dnacprStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "keySafeHint" TEXT;

-- AlterTable: care_visits (ECM GPS check-in/out & variance)
ALTER TABLE "care_visits"
  ADD COLUMN IF NOT EXISTS "checkInLat" DECIMAL(9,6),
  ADD COLUMN IF NOT EXISTS "checkInLng" DECIMAL(9,6),
  ADD COLUMN IF NOT EXISTS "checkOutLat" DECIMAL(9,6),
  ADD COLUMN IF NOT EXISTS "checkOutLng" DECIMAL(9,6),
  ADD COLUMN IF NOT EXISTS "ecmVarianceMinutes" INTEGER;

CREATE INDEX IF NOT EXISTS "care_visits_organisationId_staffProfileId_scheduledDate_idx"
  ON "care_visits"("organisationId", "staffProfileId", "scheduledDate");

-- AlterTable: incidents (body map & CQC/RIDDOR)
ALTER TABLE "incidents"
  ADD COLUMN IF NOT EXISTS "bodyMapMarkers" JSONB,
  ADD COLUMN IF NOT EXISTS "safeguardingReferred" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "cqcNotifiable" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "riddorReportable" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "familyNotifiedAt" TIMESTAMP(3);

-- CreateTable: client_medications
CREATE TABLE IF NOT EXISTS "client_medications" (
    "id" UUID NOT NULL,
    "organisationId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "dosage" TEXT NOT NULL,
    "route" TEXT NOT NULL DEFAULT 'Oral',
    "scheduleTimes" TEXT[] NOT NULL DEFAULT ARRAY['08:00']::TEXT[],
    "instructions" TEXT,
    "isPrn" BOOLEAN NOT NULL DEFAULT false,
    "prnProtocol" TEXT,
    "isControlledDrug" BOOLEAN NOT NULL DEFAULT false,
    "stockCount" INTEGER,
    "prescriber" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "client_medications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "client_medications_organisationId_clientId_isActive_idx"
  ON "client_medications"("organisationId", "clientId", "isActive");

ALTER TABLE "client_medications"
  ADD CONSTRAINT "client_medications_organisationId_fkey"
  FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "client_medications"
  ADD CONSTRAINT "client_medications_clientId_organisationId_fkey"
  FOREIGN KEY ("clientId", "organisationId") REFERENCES "clients"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable: medication_administrations
CREATE TABLE IF NOT EXISTS "medication_administrations" (
    "id" UUID NOT NULL,
    "organisationId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "medicationId" UUID NOT NULL,
    "visitId" UUID,
    "administeredById" UUID NOT NULL,
    "witnessedById" UUID,
    "status" "MedicationAdminStatus" NOT NULL,
    "doseGiven" TEXT,
    "prnReason" TEXT,
    "outcomeNotes" TEXT,
    "administeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "medication_administrations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "medication_administrations_organisationId_administeredAt_idx"
  ON "medication_administrations"("organisationId", "administeredAt");

CREATE INDEX IF NOT EXISTS "medication_administrations_organisationId_clientId_administer_idx"
  ON "medication_administrations"("organisationId", "clientId", "administeredAt");

ALTER TABLE "medication_administrations"
  ADD CONSTRAINT "medication_administrations_organisationId_fkey"
  FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "medication_administrations"
  ADD CONSTRAINT "medication_administrations_clientId_organisationId_fkey"
  FOREIGN KEY ("clientId", "organisationId") REFERENCES "clients"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "medication_administrations"
  ADD CONSTRAINT "medication_administrations_medicationId_fkey"
  FOREIGN KEY ("medicationId") REFERENCES "client_medications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "medication_administrations"
  ADD CONSTRAINT "medication_administrations_visitId_fkey"
  FOREIGN KEY ("visitId") REFERENCES "care_visits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "medication_administrations"
  ADD CONSTRAINT "medication_administrations_administeredById_organisationId_fkey"
  FOREIGN KEY ("administeredById", "organisationId") REFERENCES "memberships"("id", "organisationId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "medication_administrations"
  ADD CONSTRAINT "medication_administrations_witnessedById_organisationId_fkey"
  FOREIGN KEY ("witnessedById", "organisationId") REFERENCES "memberships"("id", "organisationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable: mobile_session_tokens
CREATE TABLE IF NOT EXISTS "mobile_session_tokens" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "organisationId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "deviceName" TEXT,
    "platform" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "mobile_session_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "mobile_session_tokens_tokenHash_key"
  ON "mobile_session_tokens"("tokenHash");
CREATE INDEX IF NOT EXISTS "mobile_session_tokens_userId_revokedAt_idx"
  ON "mobile_session_tokens"("userId", "revokedAt");
CREATE INDEX IF NOT EXISTS "mobile_session_tokens_expiresAt_idx"
  ON "mobile_session_tokens"("expiresAt");

ALTER TABLE "mobile_session_tokens"
  ADD CONSTRAINT "mobile_session_tokens_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "mobile_session_tokens"
  ADD CONSTRAINT "mobile_session_tokens_organisationId_fkey"
  FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable: device_push_tokens
CREATE TABLE IF NOT EXISTS "device_push_tokens" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "organisationId" UUID NOT NULL,
    "expoPushToken" TEXT NOT NULL,
    "platform" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "device_push_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "device_push_tokens_expoPushToken_key"
  ON "device_push_tokens"("expoPushToken");
CREATE INDEX IF NOT EXISTS "device_push_tokens_organisationId_userId_idx"
  ON "device_push_tokens"("organisationId", "userId");

ALTER TABLE "device_push_tokens"
  ADD CONSTRAINT "device_push_tokens_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "device_push_tokens"
  ADD CONSTRAINT "device_push_tokens_organisationId_fkey"
  FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
