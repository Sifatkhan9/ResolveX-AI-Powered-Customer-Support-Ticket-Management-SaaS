-- Rename token -> tokenHash (preserves existing rows) and add audit timestamps
ALTER TABLE "Invitation" RENAME COLUMN "token" TO "tokenHash";
ALTER INDEX "Invitation_token_key" RENAME TO "Invitation_tokenHash_key";
ALTER TABLE "Invitation" ADD COLUMN "acceptedAt" TIMESTAMP(3);
ALTER TABLE "Invitation" ADD COLUMN "revokedAt" TIMESTAMP(3);
