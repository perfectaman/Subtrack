-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'PAUSED', 'CANCELLED', 'UPCOMING');

-- CreateEnum
CREATE TYPE "SubscriptionCategory" AS ENUM ('VIDEO', 'MUSIC', 'CLOUD_STORAGE', 'PRODUCTIVITY', 'MOBILE_APP', 'SOFTWARE', 'GAMING', 'PHONE', 'INTERNET', 'NEWS', 'FITNESS', 'OTHER');

-- CreateEnum
CREATE TYPE "IntervalUnit" AS ENUM ('DAY', 'WEEK', 'MONTH', 'YEAR');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CREDIT_CARD', 'DEBIT_CARD', 'BANK_DEBIT', 'PAYPAL', 'APP_STORE', 'GIFT_CARD', 'OTHER');

-- CreateEnum
CREATE TYPE "UsageLevel" AS ENUM ('UNSPECIFIED', 'USED', 'RARELY_USED', 'UNUSED');

-- CreateTable
CREATE TABLE "Subscription" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "category" "SubscriptionCategory" NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'CAD',
    "intervalUnit" "IntervalUnit" NOT NULL,
    "intervalCount" INTEGER NOT NULL,
    "nextPaymentDate" DATE,
    "anchorDate" DATE,
    "startDate" DATE,
    "status" "SubscriptionStatus" NOT NULL,
    "usage" "UsageLevel" NOT NULL DEFAULT 'UNSPECIFIED',
    "cancellationConfirmedOn" DATE,
    "endDate" DATE,
    "paymentMethod" "PaymentMethod",
    "paymentLabel" VARCHAR(60),
    "url" VARCHAR(500),
    "notes" VARCHAR(2000),
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionPayment" (
    "id" UUID NOT NULL,
    "subscriptionId" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "paidOn" DATE NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriptionPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Subscription_userId_archivedAt_idx" ON "Subscription"("userId", "archivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPayment_subscriptionId_paidOn_key" ON "SubscriptionPayment"("subscriptionId", "paidOn");

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
