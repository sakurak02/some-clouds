import { buildDevelopment } from "./build-development.mjs";
import { buildReading } from "./build-reading.mjs";
import { finalizeSEO } from "./seo.mjs";

try {
  const developmentEntries = await buildDevelopment();
  const readingEntries = await buildReading();
  await finalizeSEO({ developmentEntries, readingEntries });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
