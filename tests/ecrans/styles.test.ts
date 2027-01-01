import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// « info » est une variante des encadrés (.al.info) : un style .info seul leur retirerait leur marge intérieure.
test("aucun style .info général ne déforme les encadrés", () => {
  expect(readFileSync("src/styles.css", "utf8")).not.toMatch(/(^|[},\s])\.info\b/m);
});
