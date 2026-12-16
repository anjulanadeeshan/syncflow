CREATE TABLE "rate_limit_hits" (
    "key" VARCHAR(200) NOT NULL,
    "window_start" TIMESTAMPTZ(3) NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "rate_limit_hits_pkey" PRIMARY KEY ("key","window_start")
);

CREATE INDEX "rate_limit_hits_window_start_idx" ON "rate_limit_hits"("window_start");
