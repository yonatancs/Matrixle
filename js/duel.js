// 1V1: invitations and results between two accounts, kept in one Firestore record per host.
// Everything goes through the Firestore REST API of js/account.js. No page code here.
globalThis.MatrixDuel = (() => {
  const A = globalThis.MatrixAccount;
  // An invitation that nobody answered is over after this long.
  const FRESH = 10 * 60e3;

  const read = doc => ({ ...Object.fromEntries(Object.entries(doc.fields).map(([k, v]) => [k, v.stringValue])), host: doc.name.split('/').pop(), version: doc.updateTime });
  const write = (user, path, data, mask, version) => A.request(user, ':commit', { writes: [{
    update: { name: `${A.DOCS}${path}`, fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, { stringValue: v }])) },
    ...(mask ? { updateMask: { fieldPaths: mask } } : {}),
    ...(version ? { currentDocument: { updateTime: version } } : {}),
  }] });
  // A name written by another player counts only if it really is the name of that key.
  const genuine = async (name, key) => !!name && (await A.keyOf(name)) === key;

  // Lets others find this player's name.
  const announce = async user => write(user, `/names/${await A.keyOf(user.name)}`, { name: user.name });

  // Invites a player and returns the match. look: how the host's avatar looks, for the guest. Throws 'self', or 'missing' when there is no such name.
  const invite = async (user, name, look) => {
    const host = await A.keyOf(user.name), guest = await A.keyOf(name);
    if (host === guest) throw Object.assign(new Error('self'), { code: 'self' });
    const found = read(await A.request(user, `/names/${guest}`)).name;
    const id = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
    await write(user, `/duels/${host}`, { id, name: user.name, guest, state: 'invited', game: JSON.stringify({ look }), hostResult: '', guestResult: '' });
    return { host, id, side: 'host', foe: (await genuine(found, guest)) ? found : A.clean(name), state: 'invited', at: Date.now() };
  };

  // Invitations waiting for this player, newest first.
  const incoming = async user => {
    const is = (field, value) => ({ fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } });
    const rows = await A.request(user, ':runQuery', { structuredQuery: { from: [{ collectionId: 'duels' }], limit: 5,
      where: { compositeFilter: { op: 'AND', filters: [is('guest', await A.keyOf(user.name)), is('state', 'invited')] } } } });
    const list = [];
    for (const { document, readTime } of rows) {
      if (!document) continue;
      const d = read(document);
      // Old ones are closed, so they are not fetched again.
      if (Date.parse(readTime) - Date.parse(d.version) > FRESH) change(user, d.host, d.id, () => ({ state: 'declined' })).catch(() => {});
      else if (await genuine(d.name, d.host)) list.push(d);
    }
    return list.sort((a, b) => (a.version < b.version ? 1 : -1));
  };

  // The record of a match, or null when it is no longer the one with this id.
  const fetchMatch = async (user, host, id) => {
    try { const d = read(await A.request(user, `/duels/${host}`)); return d.id === id ? d : null; }
    catch (e) { if (e.code === 'missing' || e.code === 'denied') return null; throw e; }
  };

  // Changes some fields. edit gets the current record and returns them, or null to leave it as it
  // is. Tries again if the other player wrote in between. Returns the record, or null if it is gone.
  const change = async (user, host, id, edit) => {
    for (let tries = 0; ; tries++) {
      const d = await fetchMatch(user, host, id), fields = d && edit(d);
      if (!fields) return d;
      try { await write(user, `/duels/${host}`, fields, Object.keys(fields), d.version); return { ...d, ...fields }; }
      catch (e) { if (e.code !== 'conflict' || tries > 3) throw e; }
    }
  };

  // What the players write comes back as text from the other side, so it is checked here.
  const parse = text => { try { return JSON.parse(text) || null; } catch { return null; } };
  const result = text => { const r = parse(text); return r && r.ms !== undefined ? { ms: Number.isFinite(r.ms) && r.ms >= 0 ? r.ms : 0, gaveUp: r.gaveUp === true, left: r.left === true } : null; };
  const game = text => {
    const g = parse(text);
    return g && ['computer', 'manual', 'paper'].includes(g.mode) && ['reduce', 'homogeneous'].includes(g.kind) && typeof g.seed === 'string' ? { mode: g.mode, kind: g.kind, seed: g.seed } : null;
  };
  // The avatar of the player who wrote this text, or ''.
  const look = text => { const r = parse(text); return r && typeof r.look === 'string' ? r.look.slice(0, 90) : ''; };
  // 1 when a is better, -1 when b is, 0 for a draw. The shorter time wins; not solving loses.
  const compare = (a, b) => { const t = r => (r.gaveUp || r.left ? Infinity : r.ms), x = t(a), y = t(b); return x === y ? 0 : x < y ? 1 : -1; };

  return { FRESH, announce, invite, incoming, fetch: fetchMatch, change, look, result, game, compare };
})();
