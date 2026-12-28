// Friends, the card that each player shows, and the table of winners. No page code here.
globalThis.MatrixFriends = (() => {
  const A = globalThis.MatrixAccount, C = globalThis.MatrixCloud;
  // One record for each two players, named by both keys in order:
  //   players: both keys, names: beside them, from: who asked, yes: whether the other one agreed.
  const path = (a, b) => `/friends/${[a, b].sort().join('_')}`;
  const other = async (user, { data: d }) => {
    const me = await A.keyOf(user.name), i = d.players[0] === me ? 1 : 0;
    return { key: d.players[i], name: await C.nameOf(d.names[i], d.players[i]), yes: d.yes === true, asked: d.from === me };
  };
  const all = async (user, more = []) => Promise.all((await C.find(user, 'friends', [['players', 'ARRAY_CONTAINS', await A.keyOf(user.name)], ...more], 100)).map(r => other(user, r)));

  // Everyone: friends (yes), those this player asked (asked), and those who asked this player.
  const list = user => all(user);
  // Those who wait for this player's answer.
  const requests = async user => (await all(user, [['yes', 'EQUAL', false]])).filter(x => !x.asked);
  const accept = async (user, key) => C.change(user, path(await A.keyOf(user.name), key), d => (d.yes ? null : { ...d, yes: true }));
  const remove = async (user, key) => C.drop(user, path(await A.keyOf(user.name), key));
  // Asks a player by name. If that player asked first, this agrees. Returns {name, yes}.
  const ask = async (user, name) => {
    const me = { key: await A.keyOf(user.name), name: user.name }, them = await C.lookup(user, name), at = path(me.key, them.key);
    const old = await C.get(user, at);
    if (old && old.data.from !== me.key && !old.data.yes) await accept(user, them.key);
    if (old) return { name: them.name, yes: old.data.yes || old.data.from !== me.key };
    const both = [me, them].sort((a, b) => (a.key < b.key ? -1 : 1));
    await C.save(user, at, { players: both.map(x => x.key), names: both.map(x => x.name), from: me.key, yes: false });
    return { name: them.name, yes: false };
  };

  // A card: {name, look, points, streak, until: the last day on which the streak still holds,
  // longest, wins, fights}. Friends see it, and the best ones are in the table.
  const card = async (user, key) => { const r = await C.get(user, `/cards/${key}`); return r && { ...r.data, key, name: await C.nameOf(r.data.name, key) }; };
  // Shows this card to others and returns what was saved. The rules let wins go up by one each
  // time, and never down.
  const publish = async (user, mine) => {
    const at = `/cards/${await A.keyOf(user.name)}`, now = await C.get(user, at), had = now ? now.data : { wins: 0, fights: 0 };
    const wins = Math.max(had.wins, Math.min(mine.wins, had.wins + 1)), next = { ...mine, wins, fights: Math.max(had.fights, mine.fights, wins) };
    await C.save(user, at, next, now ? now.version : undefined);
    return next;
  };
  // The five players with the most wins. Of those with the same number, whoever needed fewer battles is first.
  const top = async user => Promise.all((await C.find(user, 'cards', [['wins', 'GREATER_THAN', 0]], 5, 'wins'))
    .sort((a, b) => b.data.wins - a.data.wins || a.data.fights - b.data.fights)
    .map(async r => ({ key: r.id, name: await C.nameOf(r.data.name, r.id), look: String(r.data.look), wins: r.data.wins, me: r.id === await A.keyOf(user.name) })));

  return { list, requests, ask, accept, remove, card, publish, top };
})();
