/*
  Warnings:

  - You are about to drop the column `totalBodies` on the `Operation` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "DetectionType" AS ENUM ('BODY', 'FLAME', 'GAS_THRESHOLD', 'STRUCTURAL_ALERT');

-- CreateEnum
CREATE TYPE "CommandSource" AS ENUM ('APP', 'REMOTE');

-- CreateEnum
CREATE TYPE "CommandType" AS ENUM ('MOVE', 'STOP', 'SET_SPEED', 'MONITORING_ON', 'MONITORING_OFF', 'MICROWAVE_ON', 'MICROWAVE_OFF', 'PUMP_ON', 'PUMP_OFF', 'LIGHT_TOGGLE', 'CAMERA_MODE', 'NOZZLE_AIM');

-- AlterEnum
ALTER TYPE "RobotStatus" ADD VALUE 'MAINTENANCE';

-- DropIndex
DROP INDEX "SensorReading_time_idx";

-- AlterTable
ALTER TABLE "Operation" DROP COLUMN "totalBodies",
ADD COLUMN     "gasThresholdBreached" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "peakGasLevel" DOUBLE PRECISION,
ADD COLUMN     "pumpActivations" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pumpRuntimeSeconds" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "totalBodiesDetected" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "totalStructuralAlerts" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Robot" ADD COLUMN     "activeOperatorId" TEXT;

-- AlterTable
ALTER TABLE "SensorReading" ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "lng" DOUBLE PRECISION,
ADD COLUMN     "motorCurrentLeft" DOUBLE PRECISION,
ADD COLUMN     "motorCurrentRight" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "DetectionEvent" (
    "id" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "type" "DetectionType" NOT NULL,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "confidence" DOUBLE PRECISION,
    "notes" TEXT,

    CONSTRAINT "DetectionEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommandLog" (
    "id" TEXT NOT NULL,
    "robotId" TEXT NOT NULL,
    "source" "CommandSource" NOT NULL,
    "type" "CommandType" NOT NULL,
    "payload" JSONB,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledged" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CommandLog_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Robot" ADD CONSTRAINT "Robot_activeOperatorId_fkey" FOREIGN KEY ("activeOperatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DetectionEvent" ADD CONSTRAINT "DetectionEvent_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "Operation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommandLog" ADD CONSTRAINT "CommandLog_robotId_fkey" FOREIGN KEY ("robotId") REFERENCES "Robot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE EXTENSION IF NOT EXISTS timescaledb;
SELECT create_hypertable('"SensorReading"', 'time',  if_not_exists => true);