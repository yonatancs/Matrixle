// The records that players share, in Firestore: reading, searching and changing them, over the
// requests of js/account.js. What is in them is up to js/battles.js and js/friends.js.
globalThis.MatrixCloud = (() => {
  const A = globalThis.MatrixAccount;

  // Firestore wraps every value in its type.
  const each = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
  const wrap = v => (typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) }
    : Array.isArray(v) ? { arrayValue: { values: v.map(wrap) } } : { mapValue: { fields: each(v, wrap) } });
  const unwrap = v => ('integerValue' in v ? Number(v.integerValue) : 'arrayValue' in v ? (v.arrayValue.values || []).map(unwrap)
    : 'mapValue' in v ? each(v.mapValue.fields || {}, unwrap) : Object.values(v)[0]);
  // {id, data, version, born, at}: version is the time of the last change, as the server writes it.
  // at and born are the same and the time of creation, in milliseconds.
  const record = (id, data, version, born) => ({ id, data, version, born, at: Date.parse(version) });
  const read = d => record(d.name.split('/').pop(), each(d.fields || {}, unwrap), d.updateTime, Date.parse(d.createTime));

  // The server's clock, as far as its answers tell. A device's own clock may be wrong.
  let ahead = 0;
  const hear = time => { if (time) ahead = Date.parse(time) - Date.now(); };
  const now = () => Date.now() + ahead;

  // A record, or null when there is none or it is not this player's to see.
  const get = async (user, path) => {
    try { return read(await A.request(user, path)); } catch (e) { if (e.code === 'missing' || e.code === 'denied') return null; throw e; }
  };
  // where: [field, operator, value] lists that must all hold. Sorted by the names of the records, or by the field `most`, largest first.
  const find = async (user, collection, where, limit, most) => {
    const rows = await A.request(user, ':runQuery', { structuredQuery: { from: [{ collectionId: collection }], limit,
      where: { compositeFilter: { op: 'AND', filters: where.map(([field, op, value]) => ({ fieldFilter: { field: { fieldPath: field }, op, value: wrap(value) } })) } },
      ...(most ? { orderBy: [{ field: { fieldPath: most }, direction: 'DESCENDING' }] } : {}) } });
    hear(rows.length && rows[0].readTime);
    return rows.filter(r => r.document).map(r => ({ ...read(r.document), age: Date.parse(r.readTime) - Date.parse(r.document.updateTime) }));
  };
  // Writes whole records, all of them or none: {path, data, version} over the version last seen, or
  // a new one when there is no version. Throws 'conflict' if someone else wrote meanwhile. Returns the new versions.
  const commit = async (user, list) => {
    const r = await A.request(user, ':commit', { writes: list.map(({ path, data, version }) => ({
      update: { name: `${A.DOCS}${path}`, fields: each(data, wrap) }, currentDocument: version ? { updateTime: version } : { exists: false },
    })) });
    hear(r.commitTime);
    return r.writeResults.map(x => x.updateTime || r.commitTime);
  };
  const save = async (user, path, data, version) => (await commit(user, [{ path, data, version }]))[0];
  const drop = (user, path) => A.request(user, ':commit', { writes: [{ delete: `${A.DOCS}${path}` }] });

  // Changes a record. edit gets its data, and the whole record, and returns the new data, or null to leave it as it is.
  // Tries again if someone else wrote in between. The server may then answer 'denied', because the
  // rules compare with the newer record. Returns the record, or null if there is none.
  const change = async (user, path, edit) => {
    for (let tries = 0, refused = ''; ; tries++) {
      const r = await get(user, path), data = r && edit(r.data, r);
      if (!data) return r;
      if (refused === r.version) throw Object.assign(new Error('denied'), { code: 'denied' });
      try { return record(r.id, data, await save(user, path, data, r.version), r.born); }
      catch (e) {
        if (e.code !== 'conflict' && e.code !== 'denied' || tries > 7) throw e;
        refused = e.code === 'denied' ? r.version : '';
        await new Promise(f => setTimeout(f, 50 + Math.random() * 300));
      }
    }
  };

  // A name that another player wrote counts only if it really is the name of that key.
  const genuine = async (name, key) => typeof name === 'string' && (await A.keyOf(name)) === key;
  const nameOf = async (name, key) => ((await genuine(name, key)) ? name : 'שחקן');
  // Lets others find this player by name.
  const announce = async user => {
    try { await save(user, `/names/${await A.keyOf(user.name)}`, { name: user.name }); } catch (e) { if (e.code !== 'conflict') throw e; }
  };
  // Another player by name, as {key, name}. Throws 'self', or 'missing' when there is no such name.
  const lookup = async (user, name) => {
    const key = await A.keyOf(name);
    if (key === await A.keyOf(user.name)) throw Object.assign(new Error('self'), { code: 'self' });
    const found = await get(user, `/names/${key}`);
    if (!found) throw Object.assign(new Error('missing'), { code: 'missing', name: A.clean(name) });
    return { key, name: (await genuine(found.data.name, key)) ? found.data.name : A.clean(name) };
  };

  return { now, get, find, commit, save, drop, change, nameOf, announce, lookup };
})();
