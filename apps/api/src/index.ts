import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { db } from "./db.ts";
import { initializePeopleSchema } from "./modules/people/schema.ts";
import { peopleRoutes } from "./modules/people/routes.ts";
import { initializeDutySchema } from "./modules/duty/schema.ts";
import { dutyRoutes } from "./modules/duty/routes.ts";
import { nfcRoutes } from "./modules/duty/nfc.ts";
import { initializeCountersSchema } from "./modules/counters/schema.ts";
import { counterRoutes } from "./modules/counters/routes.ts";
import { parseDisabledModules } from "./modules/config.ts";
import { initializeInterventionsSchema } from "./modules/interventions/schema.ts";
import { interventionRoutes } from "./modules/interventions/routes.ts";
import { initializeAuthSchema } from "./modules/auth/schema.ts";
import {
    authenticatedAuthRoutes,
    publicAuthRoutes,
} from "./modules/auth/routes.ts";
import { requireAuthentication } from "./modules/auth/middleware.ts";

const disabledModules = parseDisabledModules();
initializePeopleSchema();
await initializeAuthSchema();
initializeDutySchema();
if (!disabledModules.includes("counters")) {
    initializeCountersSchema();
}
if (!disabledModules.includes("interventions")) {
    initializeInterventionsSchema();
}
db.prepare("SELECT 1").get();

const app = express();
const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";

app.use(
    cors({
        origin: webOrigin,
        credentials: true,
    }),
);
app.use(express.json());
app.use((req, res, next) => {
    const origin = req.get("origin");
    if (origin && origin !== webOrigin) {
        return res.status(403).json({ error: "Origin is not allowed" });
    }
    next();
});
app.use(
    "/api",
    rateLimit({
        windowMs: 60 * 1000,
        limit: 120,
        standardHeaders: true,
        legacyHeaders: false,
    }),
);

app.use("/api/auth", publicAuthRoutes);
app.use("/api", requireAuthentication);
app.use("/api/auth", authenticatedAuthRoutes);
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/modules", (_req, res) => res.json({ disabledModules }));
app.use("/api", peopleRoutes, dutyRoutes);
app.use("/api", nfcRoutes);
if (!disabledModules.includes("counters")) {
    app.use("/api", counterRoutes);
}
if (!disabledModules.includes("interventions")) {
    app.use("/api", interventionRoutes);
}
app.use("/api", nfcRoutes);

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
