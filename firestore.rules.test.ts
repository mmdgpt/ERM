import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('firestore.rules starts with rules_version 2 and default-deny catch-all', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('every collection in firebase-blueprint.json has an explicit match block', () => {
  const paths = Object.keys(blueprint.firestore || {});
  assert.ok(paths.length >= 12);
  for (const path of paths) {
    assert.ok(rules.includes(`match ${path}`), `Missing match block for ${path}`);
  }
});

test('Dirty Dozen security invariants are enforced', () => {
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /request\.auth\.token\.email == 'mmdgptt@gmail\.com'/);
  assert.match(rules, /isValidId\(/);
  assert.match(rules, /existing\(\)\.status != 'delivered'/);
  assert.match(rules, /incoming\(\)\.role == 'production_operator'/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly/);
  assert.doesNotMatch(rules, /allow list:\s*if isSignedIn\(\);/);
});
