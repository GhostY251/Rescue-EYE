-- CreateTable
CREATE TABLE "Operation" (
    "id" TEXT NOT NULL,
    "robotId" TEXT NOT NULL,
    "technicianId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "totalBodies" INTEGER NOT NULL DEFAULT 0,
    "recordingUrl" TEXT,
    "notes" TEXT,

    CONSTRAINT "Operation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SensorReading" (
    "time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "robotId" TEXT NOT NULL,
    "gas" DOUBLE PRECISION,
    "temp" DOUBLE PRECISION,
    "humidity" DOUBLE PRECISION,
    "flame" BOOLEAN,
    "rain" BOOLEAN,
    "accelX" DOUBLE PRECISION,
    "accelY" DOUBLE PRECISION,
    "accelZ" DOUBLE PRECISION,
    "gyroX" DOUBLE PRECISION,
    "gyroY" DOUBLE PRECISION,
    "gyroZ" DOUBLE PRECISION,
    "vibration" DOUBLE PRECISION,
    "speedLeft" DOUBLE PRECISION,
    "speedRight" DOUBLE PRECISION,
    "battery" DOUBLE PRECISION,
    "waterLevel" DOUBLE PRECISION,
    "bodyDetected" BOOLEAN,

    CONSTRAINT "SensorReading_pkey" PRIMARY KEY ("time","robotId")
);



-- AddForeignKey
ALTER TABLE "Operation" ADD CONSTRAINT "Operation_robotId_fkey" FOREIGN KEY ("robotId") REFERENCES "Robot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Operation" ADD CONSTRAINT "Operation_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SensorReading" ADD CONSTRAINT "SensorReading_robotId_fkey" FOREIGN KEY ("robotId") REFERENCES "Robot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE EXTENSION IF NOT EXISTS timescaledb;
SELECT create_hypertable('"SensorReading"', 'time');