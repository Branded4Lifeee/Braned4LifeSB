import { expect, it } from 'vitest';
import { firebase, firebaseProblem } from '../worker/push';
const good = { type: 'service_account', project_id: 'p', client_email: 'a@b', private_key: '-----BEGIN PRIVATE KEY-----\nAAA\n-----END PRIVATE KEY-----\n' };
it('reads keys pasted in odd ways', () => {
  expect(firebase({ FIREBASE_SERVICE_ACCOUNT: JSON.stringify(good, null, 2) } as never)?.project_id).toBe('p');
  const broken = JSON.stringify(good, null, 2).replace(/\\n/g, '\n');
  expect(firebase({ FIREBASE_SERVICE_ACCOUNT: broken } as never)?.private_key).toContain('AAA');
  expect(firebase({ FIREBASE_SERVICE_ACCOUNT: btoa(JSON.stringify(good)) } as never)?.client_email).toBe('a@b');
  expect(firebaseProblem({ FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ project_info: {} }) } as never)).toMatch(/google-services/);
  expect(firebaseProblem({ FIREBASE_SERVICE_ACCOUNT: '{"project_id":"p"}' } as never)).toMatch(/client_email, private_key/);
  expect(firebaseProblem({} as never)).toBe('not set');
});
