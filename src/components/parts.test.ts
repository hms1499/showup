import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const root = new URL("..", import.meta.url).pathname;
const screens = readdirSync(root, { recursive: true, encoding: "utf8" })
  .filter((file) => /^(app|components)\/.*\.tsx$/.test(file) && !file.endsWith("/ui.tsx"))
  .map((file) => [file, readFileSync(root + file, "utf8")] as const);

test("no screen changes a button's height, padding or text size", () => {
  const changed = screens.flatMap(([file, code]) =>
    [...code.matchAll(/<Button(?:Link)?\b[^<]*?className=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
      .map((tag) => tag[1] ?? tag[2])
      .filter((style) => /(?:^|[\s:])(?:min-h-|h-|p-|px-|py-|text-(?:sm|base|card|section|page|display|\[))/.test(style))
      .map((style) => `${file}: ${style}`));
  expect(screens.length).toBeGreaterThan(20);
  expect(changed).toEqual([]);
});

// Tailwind drops a class it doesn't know without a word, so an old name would leave plain text.
test("every screen uses the six text sizes", () => {
  const old = screens.flatMap(([file, code]) => [...code.matchAll(/text-(?:lg|\d?xl)\b/g)].map((size) => `${file}: ${size[0]}`));
  expect(old).toEqual([]);
});
