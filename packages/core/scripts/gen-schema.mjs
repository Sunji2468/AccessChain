// Writes schema/entrance-record.schema.json from the Zod definition. Run: npm run schema
import { writeFile } from "node:fs/promises";
import { entranceRecordJsonSchema } from "../dist/index.js";
const schema = { $id: "https://github.com/Sunji2468/AccessChain/blob/main/packages/core/schema/entrance-record.schema.json", title: "AccessChain Entrance Record 0.1 (open-source proposal, not a standard)", ...entranceRecordJsonSchema() };
await writeFile(new URL("../schema/entrance-record.schema.json", import.meta.url), `${JSON.stringify(schema, null, 2)}\n`);
console.log("wrote schema/entrance-record.schema.json");
