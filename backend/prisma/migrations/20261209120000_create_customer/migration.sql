-- CreateTable
CREATE TABLE "Customer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "companyName" TEXT,
    "contactPerson" TEXT,
    "uidNumber" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "street" TEXT NOT NULL,
    "zip" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "demoKey" TEXT,
    CONSTRAINT "Customer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Customer_demoKey_key" ON "Customer"("demoKey");

-- CreateIndex
CREATE INDEX "Customer_userId_idx" ON "Customer"("userId");
