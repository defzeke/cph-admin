// node --test app/admin/applications/duplicates.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { findDuplicates } from "./duplicates.ts";

const person = (id, first_name, last_name, extra = {}) => ({ id, first_name, last_name, phone: null, discord_username: null, ...extra });

test("flags same name regardless of case, accents, and order", () => {
  const found = findDuplicates([person("1", "José", "Dela Cruz"), person("2", "dela cruz", "JOSE"), person("3", "Maria", "Santos")]);
  assert.deepEqual(found.get("1"), [{ id: "2", reason: "same name" }]);
  assert.deepEqual(found.get("2"), [{ id: "1", reason: "same name" }]);
  assert.equal(found.has("3"), false);
});

test("flags a typo in a long name, not in short ones", () => {
  const found = findDuplicates([
    person("1", "Christian", "Villanueva"),
    person("2", "Cristian", "Villanueva"),
    person("3", "Jo", "Li"),
    person("4", "Jo", "Lu"),
  ]);
  assert.equal(found.get("1")[0].reason, "similar name");
  assert.equal(found.has("3"), false);
});

test("flags same phone in different formats and same Discord", () => {
  const found = findDuplicates([
    person("1", "Ana", "Reyes", { phone: "+63 917 123 4567" }),
    person("2", "Bea", "Lim", { phone: "09171234567" }),
    person("3", "Carl", "Tan", { discord_username: "@CarlT" }),
    person("4", "Dan", "Go", { discord_username: "carlt" }),
  ]);
  assert.equal(found.get("1")[0].reason, "same phone");
  assert.equal(found.get("3")[0].reason, "same Discord");
});
