// Messages between accounts: groups with invite links, owners and admins;
// private conversations by message link or from a shared group; blocks,
// reports, unread counts and what deleting an account leaves.
import { describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { messagesApi, forgetMessages, tidyMessages } from '../worker/messages';
import { sha256 } from '../worker/account';

const NOW = 1_800_000_000_000;

async function setup(names = ['Ann', 'Ben', 'Cal', 'Dee']) {
  const db = fakeD1();
  const tokens: Record<string, string> = {};
  for (const name of names) {
    const id = `user${name.toLowerCase()}0000`;
    const token = `token-${name.toLowerCase()}-${'x'.repeat(24)}`;
    tokens[name] = token;
    db.raw.prepare('INSERT INTO users (id, name, colour, created, seen) VALUES (?, ?, 1, ?, ?)').run(id, name, NOW, NOW);
    db.raw.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').run(`s${name}`, await sha256(token), id, 'Phone', NOW, NOW);
  }
  let clock = NOW;
  const env = { DB: db as never };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call = async (who: string | null, method: string, path = '', body?: unknown): Promise<{ status: number; data: any }> => {
    const headers: Record<string, string> = {};
    if (who) headers.authorization = `Bearer ${tokens[who]}`;
    const r = await messagesApi(new Request(`https://x/StudyBible/api/messages${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), path.split('?')[0], env, clock++);
    return { status: r.status, data: await r.json() };
  };
  const id = (name: string) => `user${name.toLowerCase()}0000`;
  return { db, call, id };
}

describe('messages', () => {
  it('needs an account', async () => {
    const { call } = await setup();
    expect((await call(null, 'GET')).status).toBe(401);
  });

  it('makes a group, joins it by invite, talks, and counts unread', async () => {
    const { call } = await setup();
    const made = await call('Ann', 'POST', '/groups', { title: '  Tuesday   study ', about: 'We read John.' });
    expect(made.status).toBe(201);
    expect(made.data.convo.title).toBe('Tuesday study');
    const { invite } = made.data;
    const gid = made.data.convo.id;

    const peek = await call(null, 'GET', `/join/${invite}`);
    expect(peek.data).toMatchObject({ title: 'Tuesday study', members: 1, member: false });

    expect((await call('Ben', 'POST', `/join/${invite}`)).status).toBe(200);
    expect((await call('Cal', 'GET', `/c/${gid}`)).status).toBe(404);

    expect((await call('Ann', 'POST', `/c/${gid}`, { text: 'Welcome!' })).status).toBe(201);
    expect((await call('Ann', 'POST', `/c/${gid}`, { text: 'Pray for my mum', prayer: true })).status).toBe(201);
    expect((await call('Ben', 'GET', '/unread')).data.unread).toBe(2);
    expect((await call('Ann', 'GET', '/unread')).data.unread).toBe(0);

    const listed = await call('Ben', 'GET');
    expect(listed.data.convos[0]).toMatchObject({ kind: 'group', title: 'Tuesday study', unread: 2, members: 2, role: 'member' });
    expect(listed.data.convos[0].last).toMatchObject({ text: 'Pray for my mum', prayer: true, from: 'Ann' });

    const opened = await call('Ben', 'GET', `/c/${gid}`);
    expect(opened.data.messages.map((m: { text: string }) => m.text)).toEqual(['Welcome!', 'Pray for my mum']);
    expect(opened.data.members.map((m: { name: string; role: string }) => [m.name, m.role])).toEqual([['Ann', 'owner'], ['Ben', 'member']]);
    expect(opened.data.convo.invite).toBeNull();
    expect((await call('Ben', 'GET', '/unread')).data.unread).toBe(0);

    const prayer = opened.data.messages[1].n;
    expect((await call('Ben', 'POST', `/c/${gid}/m/${prayer}/praying`)).data).toEqual({ praying: 1, iPray: true });
    expect((await call('Ben', 'POST', `/c/${gid}/m/${prayer}/praying`)).data).toEqual({ praying: 0, iPray: false });

    const after = await call('Ann', 'GET', `/c/${gid}?after=${prayer}`);
    expect(after.data.messages).toEqual([]);
    expect(after.data.members).toBeUndefined();
  });

  it('muted conversations leave the badge alone', async () => {
    const { call } = await setup();
    const made = await call('Ann', 'POST', '/groups', { title: 'Choir' });
    await call('Ben', 'POST', `/join/${made.data.invite}`);
    await call('Ben', 'PATCH', `/c/${made.data.convo.id}`, { muted: true });
    await call('Ann', 'POST', `/c/${made.data.convo.id}`, { text: 'hi' });
    expect((await call('Ben', 'GET', '/unread')).data.unread).toBe(0);
    expect((await call('Ben', 'GET')).data.convos[0]).toMatchObject({ unread: 1, muted: true });
  });

  it('only owners and admins run the group', async () => {
    const { call, id } = await setup();
    const made = await call('Ann', 'POST', '/groups', { title: 'Youth' });
    const gid = made.data.convo.id;
    await call('Ben', 'POST', `/join/${made.data.invite}`);
    await call('Cal', 'POST', `/join/${made.data.invite}`);

    expect((await call('Ben', 'PATCH', `/c/${gid}`, { title: 'Mine now' })).status).toBe(403);
    expect((await call('Ben', 'POST', `/c/${gid}/invite`)).status).toBe(403);
    expect((await call('Ben', 'DELETE', `/c/${gid}/members/${id('Cal')}`)).status).toBe(403);
    expect((await call('Ben', 'PUT', `/c/${gid}/members/${id('Cal')}`, { role: 'admin' })).status).toBe(403);

    expect((await call('Ann', 'PUT', `/c/${gid}/members/${id('Ben')}`, { role: 'admin' })).status).toBe(200);
    expect((await call('Ben', 'PATCH', `/c/${gid}`, { title: 'Youth group' })).data.convo.title).toBe('Youth group');

    // A new invite link stops the old one.
    const fresh = await call('Ben', 'POST', `/c/${gid}/invite`);
    expect((await call('Dee', 'POST', `/join/${made.data.invite}`)).status).toBe(404);
    expect((await call('Dee', 'POST', `/join/${fresh.data.invite}`)).status).toBe(200);
    await call('Ben', 'DELETE', `/c/${gid}/invite`);
    expect((await call(null, 'GET', `/join/${fresh.data.invite}`)).status).toBe(404);

    // An admin removes a member and their messages, but not the owner.
    const n = (await call('Dee', 'POST', `/c/${gid}`, { text: 'spam' })).data.message.n;
    expect((await call('Cal', 'DELETE', `/c/${gid}/m/${n}`)).status).toBe(403);
    expect((await call('Ben', 'DELETE', `/c/${gid}/m/${n}`)).status).toBe(200);
    expect((await call('Ben', 'DELETE', `/c/${gid}/members/${id('Dee')}`)).status).toBe(200);
    expect((await call('Dee', 'GET', `/c/${gid}`)).status).toBe(404);
    expect((await call('Ben', 'DELETE', `/c/${gid}/members/${id('Ann')}`)).status).toBe(403);
  });

  it('hands the group on when the owner leaves, and deletes it when empty', async () => {
    const { call, id, db } = await setup();
    const made = await call('Ann', 'POST', '/groups', { title: 'Home group' });
    const gid = made.data.convo.id;
    await call('Ben', 'POST', `/join/${made.data.invite}`);
    await call('Cal', 'POST', `/join/${made.data.invite}`);
    await call('Ann', 'PUT', `/c/${gid}/members/${id('Cal')}`, { role: 'admin' });
    expect((await call('Ann', 'DELETE', `/c/${gid}/members/${id('Ann')}`)).status).toBe(200);
    const members = (await call('Ben', 'GET', `/c/${gid}`)).data.members;
    expect(members.map((m: { name: string; role: string }) => [m.name, m.role])).toEqual([['Cal', 'owner'], ['Ben', 'member']]);
    await call('Ben', 'DELETE', `/c/${gid}/members/${id('Ben')}`);
    await call('Cal', 'DELETE', `/c/${gid}/members/${id('Cal')}`);
    expect(db.raw.prepare('SELECT count(*) AS n FROM convos').get()).toEqual({ n: 0 });
  });

  it('opens a private conversation by message link or from a shared group', async () => {
    const { call, id } = await setup();
    const code = (await call('Ben', 'GET', '/me')).data.code;
    expect((await call('Ben', 'GET', '/me')).data.code).toBe(code);
    const dm = await call('Ann', 'POST', '/direct', { code });
    expect(dm.data.convo).toMatchObject({ kind: 'direct', title: 'Ben', with: { name: 'Ben' } });
    // The same pair always gets the same conversation.
    expect((await call('Ben', 'POST', '/direct', { user: id('Ann') })).status).toBe(403);
    expect((await call('Ann', 'POST', '/direct', { code })).data.convo.id).toBe(dm.data.convo.id);

    // Not by id unless you share a group.
    expect((await call('Ann', 'POST', '/direct', { user: id('Cal') })).status).toBe(403);
    const made = await call('Ann', 'POST', '/groups', { title: 'G' });
    await call('Cal', 'POST', `/join/${made.data.invite}`);
    expect((await call('Ann', 'POST', '/direct', { user: id('Cal') })).status).toBe(200);

    // A new link stops the old one.
    const fresh = (await call('Ben', 'POST', '/me')).data.code;
    expect(fresh).not.toBe(code);
    expect((await call('Cal', 'POST', '/direct', { code })).status).toBe(404);
    expect((await call('Ben', 'POST', '/direct', { code: fresh })).status).toBe(400);

    await call('Ann', 'POST', `/c/${dm.data.convo.id}`, { text: 'Hi Ben' });
    expect((await call('Ben', 'GET')).data.convos[0]).toMatchObject({ title: 'Ann', unread: 1 });

    // Leaving hides it; a new message brings it back.
    await call('Ben', 'DELETE', `/c/${dm.data.convo.id}/members/${id('Ben')}`);
    expect((await call('Ben', 'GET')).data.convos).toEqual([]);
    await call('Ann', 'POST', `/c/${dm.data.convo.id}`, { text: 'Still there?' });
    expect((await call('Ben', 'GET')).data.convos).toHaveLength(1);
  });

  it('blocks both ways in private, and hides their group messages', async () => {
    const { call, id } = await setup();
    const code = (await call('Ben', 'GET', '/me')).data.code;
    const dm = (await call('Ann', 'POST', '/direct', { code })).data.convo.id;
    const made = await call('Ann', 'POST', '/groups', { title: 'G' });
    await call('Ben', 'POST', `/join/${made.data.invite}`);
    await call('Ben', 'POST', `/c/${made.data.convo.id}`, { text: 'from Ben' });

    expect((await call('Ann', 'PUT', `/blocked/${id('Ben')}`)).status).toBe(200);
    expect((await call('Ann', 'POST', `/c/${dm}`, { text: 'x' })).status).toBe(403);
    expect((await call('Ben', 'POST', `/c/${dm}`, { text: 'x' })).status).toBe(403);
    expect((await call('Ann', 'GET', `/c/${made.data.convo.id}`)).data.messages).toEqual([]);
    expect((await call('Ann', 'GET', '/blocked')).data.blocked.map((p: { name: string }) => p.name)).toEqual(['Ben']);
    expect((await call('Ann', 'GET')).data.convos.find((c: { kind: string }) => c.kind === 'direct').blocked).toBe(true);

    await call('Ann', 'DELETE', `/blocked/${id('Ben')}`);
    expect((await call('Ann', 'POST', `/c/${dm}`, { text: 'sorry' })).status).toBe(201);
  });

  it('reports a message, and only the writer takes back in private', async () => {
    const { call, db } = await setup();
    const code = (await call('Ben', 'GET', '/me')).data.code;
    const dm = (await call('Ann', 'POST', '/direct', { code })).data.convo.id;
    const n = (await call('Ann', 'POST', `/c/${dm}`, { text: 'rude words' })).data.message.n;
    expect((await call('Ann', 'POST', `/c/${dm}/m/${n}/report`, { reason: 'x' })).status).toBe(400);
    expect((await call('Ben', 'POST', `/c/${dm}/m/${n}/report`, { reason: 'Unkind' })).status).toBe(200);
    expect(db.raw.prepare('SELECT text, reason FROM reports').all()).toEqual([{ text: 'rude words', reason: 'Unkind' }]);
    expect((await call('Ben', 'DELETE', `/c/${dm}/m/${n}`)).status).toBe(403);
    expect((await call('Ann', 'DELETE', `/c/${dm}/m/${n}`)).status).toBe(200);
  });

  it('refuses empty messages and cleans text', async () => {
    const { call } = await setup();
    const made = await call('Ann', 'POST', '/groups', { title: 'G' });
    expect((await call('Ann', 'POST', '/groups', { title: '   ' })).status).toBe(400);
    expect((await call('Ann', 'POST', `/c/${made.data.convo.id}`, { text: '  ' })).status).toBe(400);
    const sent = await call('Ann', 'POST', `/c/${made.data.convo.id}`, { text: 'a\u0000b\n\n\n\nc' + 'x'.repeat(2000) });
    expect(sent.data.message.text.startsWith('ab\n\nc')).toBe(true);
    expect(sent.data.message.text.length).toBe(1000);
  });

  it('forgets a deleted account', async () => {
    const { call, db, id } = await setup();
    const made = await call('Ann', 'POST', '/groups', { title: 'G' });
    await call('Ben', 'POST', `/join/${made.data.invite}`);
    await call('Ann', 'POST', `/c/${made.data.convo.id}`, { text: 'hello' });
    const code = (await call('Ann', 'GET', '/me')).data.code;
    await call('Cal', 'POST', '/direct', { code });
    await forgetMessages(db as never, id('Ann'));
    db.raw.prepare('DELETE FROM users WHERE id = ?').run(id('Ann'));
    const ben = await call('Ben', 'GET', `/c/${made.data.convo.id}`);
    expect(ben.data.messages).toEqual([]);
    expect(ben.data.members.map((m: { name: string; role: string }) => [m.name, m.role])).toEqual([['Ben', 'owner']]);
    expect((await call('Cal', 'GET')).data.convos).toEqual([]);
  });

  it('tidies what accounts deleted for disuse left behind', async () => {
    const { call, db, id } = await setup();
    const made = await call('Ann', 'POST', '/groups', { title: 'G' });
    await call('Ben', 'POST', `/join/${made.data.invite}`);
    const code = (await call('Ann', 'GET', '/me')).data.code;
    await call('Cal', 'POST', '/direct', { code });
    db.raw.prepare('DELETE FROM users WHERE id = ?').run(id('Ann'));
    await tidyMessages(db as never);
    expect((await call('Ben', 'GET', `/c/${made.data.convo.id}`)).data.convo.role).toBe('owner');
    expect((await call('Cal', 'GET')).data.convos).toEqual([]);
  });
});
