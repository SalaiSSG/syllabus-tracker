-- AlterTable
ALTER TABLE "CompletionRequest" ADD COLUMN     "rejectionReason" TEXT;

-- AlterTable
ALTER TABLE "CurriculumTransaction" ADD COLUMN     "timingStatus" TEXT NOT NULL DEFAULT 'ON_TIME';

-- AlterTable
ALTER TABLE "Evaluation" ADD COLUMN     "timingStatus" TEXT NOT NULL DEFAULT 'ON_TIME',
ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'UNIT_TEST';

-- AlterTable
ALTER TABLE "EvaluationMark" ADD COLUMN     "attendance" TEXT NOT NULL DEFAULT 'PRESENT',
ADD COLUMN     "percentage" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "GuidedPractice" ADD COLUMN     "timingStatus" TEXT NOT NULL DEFAULT 'ON_TIME';

-- AlterTable
ALTER TABLE "RemedialAction" ADD COLUMN     "required" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "RememberingRecreating" ADD COLUMN     "timingStatus" TEXT NOT NULL DEFAULT 'ON_TIME',
ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'ASSIGNMENT';
