import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import { db } from "./db.ts";
import { initializePeopleSchema } from "./modules/people/schema.ts";
import { peopleRoutes } from "./modules/people/routes.ts";
import { initializeDutySchema } from "./modules/duty/schema.ts";
import { dutyRoutes } from "./modules/duty/routes.ts";
import { createDutyNfcHandler } from "./modules/duty/nfc.ts";
import { nfcRoutes, startNfcDaemon } from "./platform/nfc.ts";
import { initializeCountersSchema } from "./modules/counters/schema.ts";
import { counterRoutes } from "./modules/counters/routes.ts";
import { parseDisabledModules } from "./modules/config.ts";
import { initializeInterventionsSchema } from "./modules/interventions/schema.ts";
import { interventionRoutes } from "./modules/interventions/routes.ts";

dotenv.config();

const disabledModules = parseDisabledModules();
initializePeopleSchema();
initializeDutySchema();
if (!disabledModules.includes("counters")) {
    initializeCountersSchema();
}
if (!disabledModules.includes("interventions")) {
    initializeInterventionsSchema();
}
db.prepare("SELECT 1").get();

const app = express();

app.use(
    cors({
        origin: "http://localhost:5173",
    }),
);
app.use(express.json());
app.use(
    "/api",
    rateLimit({
        windowMs: 60 * 1000,
        limit: 120,
        standardHeaders: true,
        legacyHeaders: false,
    }),
);

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/modules", (_req, res) => res.json({ disabledModules }));
app.use("/api", peopleRoutes, dutyRoutes);
if (!disabledModules.includes("counters")) {
    app.use("/api", counterRoutes);
}
if (!disabledModules.includes("interventions")) {
    app.use("/api", interventionRoutes);
}
app.use("/api", nfcRoutes);

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`API running on http://localhost:${port}`));

startNfcDaemon(createDutyNfcHandler());
