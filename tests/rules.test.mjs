// Firestore rules test. Run: npm run test:rules (starts the Firestore emulator).
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const OWNER = 'umutcanceyhan@gmail.com';
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-finance-tracker',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(async () => { await env.cleanup(); });

const google = (email, verified = true) => ({ email, email_verified: verified, firebase: { sign_in_provider: 'google.com' } });

test('1. no sign-in: read is denied', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'users/x/docs/meta')));
});

test('2. other Google account, own uid: read and write are denied', async () => {
  const db = env.authenticatedContext('other', google('someone@gmail.com')).firestore();
  await assertFails(getDoc(doc(db, 'users/other/docs/meta')));
  await assertFails(setDoc(doc(db, 'users/other/docs/meta'), { a: 1 }));
});

test('3. owner, verified, google.com, own uid: read and write are allowed', async () => {
  const db = env.authenticatedContext('owner', google(OWNER)).firestore();
  await assertSucceeds(setDoc(doc(db, 'users/owner/docs/meta'), { a: 1 }));
  await assertSucceeds(getDoc(doc(db, 'users/owner/docs/meta')));
});

test('4. owner, another uid path: denied', async () => {
  const db = env.authenticatedContext('owner', google(OWNER)).firestore();
  await assertFails(getDoc(doc(db, 'users/x/docs/meta')));
  await assertFails(setDoc(doc(db, 'users/x/docs/meta'), { a: 1 }));
});

test('5. owner email, not verified: denied', async () => {
  const db = env.authenticatedContext('owner', google(OWNER, false)).firestore();
  await assertFails(getDoc(doc(db, 'users/owner/docs/meta')));
});

test('6. owner email, password provider: denied', async () => {
  const db = env.authenticatedContext('owner', { email: OWNER, email_verified: true, firebase: { sign_in_provider: 'password' } }).firestore();
  await assertFails(getDoc(doc(db, 'users/owner/docs/meta')));
});

test('7. owner, path outside users/{uid}/docs: denied', async () => {
  const db = env.authenticatedContext('owner', google(OWNER)).firestore();
  await assertFails(setDoc(doc(db, 'other/x'), { a: 1 }));
});
