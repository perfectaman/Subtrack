-- CreateEnum
CREATE TYPE "LiquidAssetKind" AS ENUM ('CHEQUING', 'SAVINGS', 'CASH', 'OTHER');

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "essential" BOOLEAN;

-- AlterTable
ALTER TABLE "IncomeSource" ADD COLUMN     "continues" BOOLEAN;

-- AlterTable
ALTER TABLE "RecurringExpense" ADD COLUMN     "essential" BOOLEAN;

-- AlterTable
ALTER TABLE "BudgetLimit" ADD COLUMN     "essential" BOOLEAN;

-- AlterTable
ALTER TABLE "SavingsGoal" ADD COLUMN     "liquid" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "LiquidAsset" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "kind" "LiquidAssetKind" NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "asOf" DATE NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LiquidAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SafetySettings" (
    "userId" UUID NOT NULL,
    "emergencyMonths" INTEGER NOT NULL DEFAULT 3,
    "variableReduction" INTEGER NOT NULL DEFAULT 20,
    "notApplicable" "ReportedExpenseCategory"[],

    CONSTRAINT "SafetySettings_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "LiquidAsset_userId_idx" ON "LiquidAsset"("userId");

-- AddForeignKey
ALTER TABLE "LiquidAsset" ADD CONSTRAINT "LiquidAsset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SafetySettings" ADD CONSTRAINT "SafetySettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
