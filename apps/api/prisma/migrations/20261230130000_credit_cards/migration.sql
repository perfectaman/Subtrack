-- CreateEnum
CREATE TYPE "CardPaymentMode" AS ENUM ('MINIMUM', 'FIXED', 'FULL');

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "cardId" UUID;

-- AlterTable
ALTER TABLE "SubscriptionPayment" ADD COLUMN     "cardId" UUID;

-- AlterTable
ALTER TABLE "RecurringExpense" ADD COLUMN     "cardId" UUID;

-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "cardId" UUID;

-- CreateTable
CREATE TABLE "CreditCard" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "bank" VARCHAR(60) NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "limit" DECIMAL(10,2) NOT NULL,
    "recordedBalance" DECIMAL(10,2) NOT NULL,
    "asOf" DATE NOT NULL,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "annualRate" DECIMAL(5,2) NOT NULL,
    "minimumPayment" DECIMAL(10,2) NOT NULL,
    "paymentMode" "CardPaymentMode" NOT NULL,
    "fixedPayment" DECIMAL(10,2),
    "nextDueDate" DATE NOT NULL,
    "dueAnchor" DATE NOT NULL,
    "statementDay" INTEGER,
    "notes" VARCHAR(2000),
    "closedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CreditCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreditCardPayment" (
    "id" UUID NOT NULL,
    "cardId" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "paidOn" DATE NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreditCardPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CreditCard_userId_idx" ON "CreditCard"("userId");

-- CreateIndex
CREATE INDEX "CreditCardPayment_cardId_paidOn_idx" ON "CreditCardPayment"("cardId", "paidOn");

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "CreditCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "CreditCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringExpense" ADD CONSTRAINT "RecurringExpense_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "CreditCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "CreditCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreditCard" ADD CONSTRAINT "CreditCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreditCardPayment" ADD CONSTRAINT "CreditCardPayment_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "CreditCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
