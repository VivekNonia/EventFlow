import { disconnectDatabase } from "./db.js";

// Phase B does not require a fake account or a known production password.
// Keep this script intentionally side-effect free until a development fixture
// is explicitly supplied by a future phase.
console.log("EVENTFLOW seed: no default records are created.");
await disconnectDatabase();
