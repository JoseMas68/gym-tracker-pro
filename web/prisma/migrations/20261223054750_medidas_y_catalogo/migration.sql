-- AlterTable
ALTER TABLE "user_state" ADD COLUMN     "periodizar" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "exercise" (
    "userId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "principal" TEXT NOT NULL,
    "secundarios" TEXT[],
    "paso" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "corporal" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "exercise_pkey" PRIMARY KEY ("userId","id")
);

-- CreateTable
CREATE TABLE "body_measurement" (
    "userId" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "peso" DOUBLE PRECISION,
    "grasa" DOUBLE PRECISION,
    "cintura" DOUBLE PRECISION,
    "cadera" DOUBLE PRECISION,
    "pecho" DOUBLE PRECISION,
    "brazo" DOUBLE PRECISION,
    "muslo" DOUBLE PRECISION,
    "gemelo" DOUBLE PRECISION,
    "updatedAt" TEXT,

    CONSTRAINT "body_measurement_pkey" PRIMARY KEY ("userId","fecha")
);

-- AddForeignKey
ALTER TABLE "exercise" ADD CONSTRAINT "exercise_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "body_measurement" ADD CONSTRAINT "body_measurement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
