-- CreateEnum
CREATE TYPE "SentimentType" AS ENUM ('POSITIVE', 'NEUTRAL', 'NEGATIVE');

-- CreateEnum
CREATE TYPE "FrustrationLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "RecommendationDecision" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AiAnalysisStatus" AS ENUM ('COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "TicketAiAnalysis" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "suggestedCategoryId" TEXT,
    "suggestedCategoryName" TEXT,
    "categoryConfidence" DOUBLE PRECISION,
    "recommendedPriority" "TicketPriority",
    "priorityConfidence" DOUBLE PRECISION,
    "priorityReason" TEXT,
    "priorityDecision" "RecommendationDecision" NOT NULL DEFAULT 'PENDING',
    "priorityDecidedById" TEXT,
    "priorityDecidedAt" TIMESTAMP(3),
    "sentiment" "SentimentType",
    "frustrationLevel" "FrustrationLevel",
    "sentimentReason" TEXT,
    "contentHash" TEXT,
    "status" "AiAnalysisStatus" NOT NULL DEFAULT 'COMPLETED',
    "errorMessage" TEXT,
    "providerModel" TEXT,
    "analyzedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TicketAiAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiReplyDraft" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "draftText" TEXT NOT NULL,
    "providerModel" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiReplyDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TicketAiAnalysis_ticketId_key" ON "TicketAiAnalysis"("ticketId");

-- CreateIndex
CREATE INDEX "TicketAiAnalysis_organizationId_recommendedPriority_priorit_idx" ON "TicketAiAnalysis"("organizationId", "recommendedPriority", "priorityDecision");

-- CreateIndex
CREATE INDEX "TicketAiAnalysis_organizationId_sentiment_idx" ON "TicketAiAnalysis"("organizationId", "sentiment");

-- CreateIndex
CREATE INDEX "AiReplyDraft_ticketId_createdAt_idx" ON "AiReplyDraft"("ticketId", "createdAt");

-- CreateIndex
CREATE INDEX "AiReplyDraft_organizationId_idx" ON "AiReplyDraft"("organizationId");

-- AddForeignKey
ALTER TABLE "TicketAiAnalysis" ADD CONSTRAINT "TicketAiAnalysis_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketAiAnalysis" ADD CONSTRAINT "TicketAiAnalysis_suggestedCategoryId_fkey" FOREIGN KEY ("suggestedCategoryId") REFERENCES "TicketCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketAiAnalysis" ADD CONSTRAINT "TicketAiAnalysis_priorityDecidedById_fkey" FOREIGN KEY ("priorityDecidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiReplyDraft" ADD CONSTRAINT "AiReplyDraft_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiReplyDraft" ADD CONSTRAINT "AiReplyDraft_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
