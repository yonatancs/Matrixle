// Sign-up and sign-in with a username and a password, and one saved record per player.
// Uses Firebase Authentication and Firestore over plain fetch. No page code here.
globalThis.MatrixAccount = (() => {
  const { apiKey, projectId } = globalThis.MATRIXLE_FIREBASE || {};
  const available = !!(apiKey && projectId);
  const AUTH = 'https://identitytoolkit.googleapis.com/v1/accounts';
  const TOKEN = 'https://securetoken.googleapis.com/v1/token';
  const API = 'https://firestore.googleapis.com/v1/', DOCS = `projects/${projectId}/databases/(default)/documents`;
  const NAME_MAX = 20, PASSWORD_MIN = 5;

  // code: 'taken' | 'wrong' | 'busy' | 'offline' | 'signin' | 'conflict' | 'missing' | 'denied' | 'server'
  class AccountError extends Error { constructor(code, detail) { super(`${code}: ${detail || ''}`); this.code = code; } }

  // "Dana", " dana " and "DANA" are the same name.
  const clean = name => name.normalize('NFKC').trim().replace(/\s+/g, ' ');
  const hash = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
    .map(b => b.toString(16).padStart(2, '0')).join('');
  // Firebase signs people in by email and keeps each email unique, so every name gets its own
  // made-up address. It also asks for 6 characters or more, so it is given a hash of the password.
  const keyOf = async name => (await hash(clean(name).toLowerCase())).slice(0, 40);
  const identity = async (name, password) => {
    const key = clean(name).toLowerCase();
    return { email: `${await keyOf(name)}@players.example.com`, password: await hash(`matrixle\n${key}\n${password}`), returnSecureToken: true };
  };

  const call = async (url, options) => {
    let response, body;
    try { response = await fetch(url, { signal: AbortSignal.timeout(20e3), ...options }); body = await response.text(); } catch (e) { throw new AccountError('offline', e.message); }
    try { body = JSON.parse(body); } catch { body = {}; }
    if (response.ok) return body;
    const { message = '', status = '' } = (Array.isArray(body) ? body[0] || {} : body).error || {}; // a query answers with a list
    const code = /^EMAIL_EXISTS/.test(message) ? 'taken'
      : /^(INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND)/.test(message) ? 'wrong'
      : /^TOO_MANY_ATTEMPTS/.test(message) || response.status === 429 ? 'busy'
      : /TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(message) || response.status === 401 ? 'signin'
      : status === 'FAILED_PRECONDITION' || status === 'ALREADY_EXISTS' || response.status === 409 ? 'conflict'
      : status === 'PERMISSION_DENIED' || response.status === 403 ? 'denied'
      : response.status === 404 ? 'missing' : 'server';
    throw new AccountError(code, message);
  };
  const post = (url, body) => call(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  // user: {uid, name, refresh}. It is all that is kept in the browser. The short-lived token is not.
  let token = null; // {uid, id, until}
  const remember = (uid, id, seconds) => { token = { uid, id, until: Date.now() + (seconds - 60) * 1000 }; };
  const enter = async (action, name, password) => {
    const r = await post(`${AUTH}:${action}?key=${apiKey}`, await identity(name, password));
    remember(r.localId, r.idToken, +r.expiresIn);
    return { uid: r.localId, name: clean(name), refresh: r.refreshToken };
  };
  const bearer = async user => {
    if (!token || token.uid !== user.uid || Date.now() > token.until) {
      const r = await call(`${TOKEN}?key=${apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: user.refresh }).toString() });
      remember(r.user_id, r.id_token, +r.expires_in);
    }
    return { Authorization: `Bearer ${token.id}` };
  };
  // A Firestore request about anything but the player's own saved record. With a body it is a POST.
  // user is null for the few records that are open to everyone.
  const request = async (user, path, body) => call(`${API}${DOCS}${path}`, body
    ? { method: 'POST', headers: { ...await bearer(user), 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : user ? { headers: await bearer(user) } : {});

  const record = r => ({ name: r.fields.name.stringValue, data: JSON.parse(r.fields.data.stringValue), version: r.updateTime });
  // The saved record, or null for an account that has none yet.
  const pull = async user => {
    try { return record(await call(`${API}${DOCS}/players/${user.uid}`, { headers: await bearer(user) })); }
    catch (e) { if (e.code === 'missing') return null; throw e; }
  };
  // Saves over the version last seen, and returns the new version. If another device saved
  // meanwhile it throws 'conflict' and changes nothing.
  const push = async (user, data, version) => {
    const body = JSON.stringify({ writes: [{
      update: { name: `${DOCS}/players/${user.uid}`, fields: { name: { stringValue: user.name }, data: { stringValue: JSON.stringify(data) } } },
      currentDocument: version ? { updateTime: version } : { exists: false },
    }] });
    // keepalive lets the save finish when the page is closed; browsers allow it up to 64 KB.
    const r = await call(`${API}${DOCS}:commit`, { method: 'POST', keepalive: body.length < 60000, headers: { ...await bearer(user), 'Content-Type': 'application/json' }, body });
    return r.writeResults[0].updateTime;
  };

  // What is wrong with a name and password someone wants to sign up with, or ''.
  const problem = (name, password) => (!clean(name) ? 'name' : clean(name).length > NAME_MAX ? 'long' : [...password].length < PASSWORD_MIN ? 'password' : '');

  return { available, DOCS, NAME_MAX, PASSWORD_MIN, clean, keyOf, request, problem, signUp: (n, p) => enter('signUp', n, p), signIn: (n, p) => enter('signInWithPassword', n, p), pull, push };
})();
