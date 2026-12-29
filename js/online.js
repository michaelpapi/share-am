'use strict';
/* Google sign-in and leaderboards. The publishable key is meant to be public. */
const online = (() => {
  const db = window.supabase?.createClient('https://ymwqnabfavptwstvybpk.supabase.co', 'sb_publishable_r045yfXWZeJL_QobnNHcVw_F-xVPd8R');
  const STATES = 'Abia,Adamawa,Akwa Ibom,Anambra,Bauchi,Bayelsa,Benue,Borno,Cross River,Delta,Ebonyi,Edo,Ekiti,Enugu,FCT,Gombe,Imo,Jigawa,Kaduna,Kano,Katsina,Kebbi,Kogi,Kwara,Lagos,Nasarawa,Niger,Ogun,Ondo,Osun,Oyo,Plateau,Rivers,Sokoto,Taraba,Yobe,Zamfara,Outside Nigeria'.split(',');
  let user = null, scope = 'all';
  /* viewing = the profile on screen; back = where its Back button goes */
  let viewing = null, back = null;
  const call = async (fn, args) => { const { data, error } = await db.rpc(fn, args); if (error) throw error; return data };
  const apply = p => { if (p) { user = p; rank.load(p) } return p };
  const send = (fn, args) => { if (db && user) call(fn, args).then(apply).catch(e => console.warn(e)) };
  const note = t => { const n = $('boardNote'); if (n) n.textContent = t };

  /* the number on the Profile button: streak invites waiting for an answer */
  async function badge() {
    let n = 0;
    try { if (user) n = (await call('my_streaks')).filter(s => s.state === 'invite_in').length }
    catch (e) { return }
    if (!user) n = 0;
    $('inviteBadge').textContent = n;
    $('inviteBadge').hidden = !n;
    $('profileBtn').setAttribute('aria-label', n ? `Profile, ${n} streak ${n === 1 ? 'invite' : 'invites'}` : 'Profile');
  }

  async function signIn() {
    /* Google refuses to sign in inside the browsers built into X, WhatsApp, Instagram etc. */
    if (/Twitter|FBAN|FBAV|Instagram|WhatsApp|; wv\)/i.test(navigator.userAgent)) return note('Open this page in Chrome or Safari to sign in with Google.');
    const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
    if (error) note('Sign-in did not start. Try again.');
  }
  let timer, ticket = 0;
  /* every new screen takes a ticket, so a slow reply cannot overwrite a newer screen */
  const open = html => { ticket++; viewing = null; $('boardBody').innerHTML = html; $('board').hidden = false };
  const who = name => `data-who="${esc(name)}"`;
  const rankLine = t => `${rank.dot(t)}${rank.names[t]}`;
  const signInBtn = '<button class="go" data-act="in">Sign in with Google</button><p id="boardNote"></p>';
  async function rows() {
    const mine = ++ticket, say = t => { $('rows').innerHTML = `<li class="empty">${t}</li>` };
    if (!db) return say('The leaderboard is not available right now.');
    if (!user && scope !== 'all') return say('Sign in from Profile to see this list.');
    try {
      const p_search = $('find').value.trim();
      const list = await (scope === 'following' ? call('following_board', { p_search }) : call('board', { p_scope: scope, p_search }));
      if (mine !== ticket || !$('rows')) return;
      const empty = p_search ? 'No username matches that.' : { all: 'No players yet.', following: 'Tap a name under Everybody to follow them.', state: 'Choose your state in Profile.' }[scope];
      $('rows').innerHTML = list.map(r => `<li><button class="pick ${r.mine ? 'mine' : ''}" ${who(r.name)}><b>${r.pos}</b><span>${esc(r.name)}<small>${rankLine(r.tier)}</small></span><em>${r.pts}</em></button></li>`).join('') || `<li class="empty">${empty}</li>`;
    } catch (e) { if (mine === ticket) say('The leaderboard could not load. Try again shortly.') }
  }
  function board() {
    const tab = (id, t) => `<button class="chip ${scope === id ? 'sel' : ''}" data-scope="${id}">${t}</button>`;
    open(`<h2>Leaderboard</h2><div class="pair">${tab('all', 'Everybody')}${tab('following', 'Following')}${tab('state', 'My state')}</div>
      <input id="find" type="search" maxlength="16" autocapitalize="none" autocorrect="off" enterkeyhint="search" placeholder="Search username" aria-label="Search username"><ol id="rows"><li class="empty">Loading…</li></ol>`);
    rows();
  }

  /* ----- someone's stats ----- */
  const backBtn = '<button data-act="back">Back</button>';
  async function view(find, from) {
    back = from || back;
    open('<h2>Player</h2><p>Loading…</p>' + backBtn);
    const mine = ticket;
    viewing = find;
    let p;
    try { p = (await call('player', find))[0] }
    catch (e) { if (mine === ticket) $('boardBody').innerHTML = '<h2>Player</h2><p>That profile could not load. Try again shortly.</p>' + backBtn; return }
    if (mine !== ticket) return;
    if (!p) { $('boardBody').innerHTML = '<h2>Player</h2><p>No player has that name now.</p>' + backBtn; return }
    viewing = { p_name: p.name };
    const stat = (n, t) => `<li><b>${n}</b>${t}</li>`;
    $('boardBody').innerHTML = `<h2 class="who">${esc(p.name)}</h2>
      <p class="rankline">${rankLine(p.tier)}${p.follows_me ? ' <i class="tag2">Follows you</i>' : ''}</p>
      <ul class="stats">${stat(p.pts, 'Points')}${stat(p.meals, 'Happy plates')}${stat(p.followers, 'Followers')}${stat(p.following, 'Following')}</ul>
      ${p.mine ? '' : `<button class="${p.i_follow ? '' : 'go'}" data-act="follow" ${who(p.name)} data-on="${p.i_follow ? '' : '1'}">${p.i_follow ? 'Unfollow' : 'Follow'}</button>`}
      ${user && !p.mine ? '<div id="streaks" class="pair"></div>' : ''}<p id="boardNote" role="status"></p>${backBtn}`;
    if (user && !p.mine) streaks(mine, { name: p.name, mutual: p.i_follow && p.follows_me });
  }

  /* ----- shared streaks ----- */
  const act = (name, what, text, go) => `<button class="chip ${go ? 'sel' : ''}" data-act="streak" data-what="${what}" ${who(name)}>${text}</button>`;
  const controls = s => s.state === 'invite_in' ? act(s.name, 'accept', 'Accept', 1) + act(s.name, 'end', 'Decline')
    : act(s.name, 'end', s.state === 'active' ? 'End' : 'Cancel');
  const status = s => s.state === 'invite_in' ? 'Wants a streak with you' : s.state === 'invite_out' ? 'Invite sent'
    : `🔥 ${s.days} ${s.days === 1 ? 'day' : 'days'} · ${s.i_played && s.they_played ? 'Done today' : s.i_played ? 'Waiting for them' : 'Your turn: finish a dish'}`;
  async function streaks(mine, only) {
    try {
      const list = (await call('my_streaks')).filter(s => !only || s.name === only.name);
      const box = $('streaks');
      if (mine !== ticket || !box) return;
      if (only) box.innerHTML = list[0] ? `<p>${status(list[0])}</p>${controls(list[0])}`
        : only.mutual ? act(only.name, 'invite', 'Start a streak', 1) : '<p>Follow each other to start a streak.</p>';
      else box.innerHTML = list.map(s => `<li><button class="pick" data-from="me" ${who(s.name)}><span>${esc(s.name)}<small>${status(s)}</small></span></button>${controls(s)}</li>`).join('')
        || '<li class="empty">No streaks yet. Open the profile of someone who follows you back.</li>';
    } catch (e) {}
  }

  /* ----- your followers and the people you follow ----- */
  async function people(list) {
    const title = list === 'followers' ? 'Followers' : 'Following';
    open(`<h2>${title}</h2><ol id="rows"><li class="empty">Loading…</li></ol><p id="boardNote" role="status"></p><button data-act="me">Back</button>`);
    const mine = ticket;
    try {
      const found = await call('people', { p_list: list });
      if (mine !== ticket) return;
      $('rows').innerHTML = found.map(r => `<li><button class="pick" data-from="${list}" ${who(r.name)}><span>${esc(r.name)}<small>${rankLine(r.tier)}</small></span></button>${
        list === 'followers' ? `<button class="chip" data-act="remove" ${who(r.name)} aria-label="Remove follower ${esc(r.name)}">Remove</button>` : ''}</li>`).join('')
        || `<li class="empty">${list === 'followers' ? 'Nobody follows you yet. Share your profile.' : 'You are not following anyone yet.'}</li>`;
    } catch (e) { if (mine === ticket) $('rows').innerHTML = '<li class="empty">That list could not load. Try again shortly.</li>' }
  }

  async function profile() {
    open('<h2>Profile</h2>' + (user
      ? `<div class="pair" id="counts"><button class="chip" data-act="followers">Followers</button><button class="chip" data-act="following">Following</button></div>
         <ol id="streaks" class="list" aria-label="Streaks"></ol>
         <label>Username<input id="pName" maxlength="16" autocapitalize="none" autocorrect="off" value="${esc(user.username || '')}"></label>
         <label>State<select id="pState"><option value="">Choose your state</option>${STATES.map(s => `<option ${s === user.state ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
         <button class="go" data-act="save">Save</button><button data-act="invite">Share my profile</button><button data-act="out">Sign out</button><p id="boardNote" role="status"></p>`
      : db ? signInBtn : '<p>Sign-in is not available right now.</p>'));
    if (!user) return;
    const mine = ticket;
    streaks(mine);
    try {
      const p = (await call('player', {}))[0];
      if (mine !== ticket || !p) return;
      for (const [act, n, t] of [['followers', p.followers, 'Followers'], ['following', p.following, 'Following']]) $('counts').querySelector(`[data-act="${act}"]`).textContent = `${t}: ${n}`;
    } catch (e) {}
  }
  async function refresh(session) {
    if (!session) { user = null; return badge() }
    try { apply(await call('me')) } catch (e) { console.warn(e) }
    /* back from Google, or a session that arrived after a shared profile opened */
    const wanted = store.get('view', null) || (!$('board').hidden && viewing);
    store.set('view', null);
    badge();
    if (user && wanted) view(wanted, back || board);
  }

  if (db) {
    /* ?u=name is a shared profile. ?friend=code is an old invite link: show who sent it. */
    const q = new URLSearchParams(location.search), name = q.get('u'), code = q.get('friend');
    if (name || code) {
      history.replaceState(null, '', location.pathname);
      view(name ? { p_name: name } : { p_code: code }, board);
    }
    /* deferred: calling the database directly inside this callback can lock up supabase-js */
    db.auth.onAuthStateChange((ev, s) => setTimeout(() => { if (ev !== 'TOKEN_REFRESHED') refresh(s) }, 0));
  }

  /* look again when the player returns to the home screen or to the app */
  new MutationObserver(() => { if (!$('home').hidden) badge() }).observe($('home'), { attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) badge() });
  $('boardBtn').onclick = board;
  $('rankBtn').onclick = () => open(rank.ladder(user?.username || 'Player'));
  $('profileBtn').onclick = profile;
  $('board').addEventListener('input', e => { if (e.target.id === 'find') { clearTimeout(timer); timer = setTimeout(rows, 300) } });
  $('board').addEventListener('click', async e => {
    const s = e.target.closest('[data-scope]'), a = e.target.closest('[data-act]')?.dataset.act;
    if (e.target.closest('#boardClose')) { $('board').hidden = true; viewing = null; badge() }
    if (s) { scope = s.dataset.scope; board() }
    const pick = e.target.closest('.pick');
    if (pick) { const from = pick.dataset.from; view({ p_name: pick.dataset.who }, from === 'me' ? profile : from ? () => people(from) : board) }
    const btn = e.target.closest('[data-act]');
    if (a === 'back') (back || board)();
    if (a === 'me') profile();
    if (a === 'followers' || a === 'following') people(a);
    if (a === 'follow') {
      /* signed out: remember whose profile this is, then sign in */
      if (!user) { store.set('view', viewing); return signIn() }
      btn.disabled = true;
      try { await call('set_follow', { p_name: btn.dataset.who, p_on: !!btn.dataset.on }); if (btn.isConnected) view({ p_name: btn.dataset.who }) }
      catch (x) { btn.disabled = false; note('That did not work. Try again.') }
    }
    if (a === 'remove') {
      btn.disabled = true;
      try { await call('remove_follower', { p_name: btn.dataset.who }); if (btn.isConnected) people('followers') }
      catch (x) { btn.disabled = false; note('That did not work. Try again.') }
    }
    if (a === 'streak') {
      btn.disabled = true;
      try { await call('streak_action', { p_name: btn.dataset.who, p_action: btn.dataset.what }); badge(); if (btn.isConnected) viewing ? view(viewing) : profile() }
      catch (x) { btn.disabled = false; note(/already have 5|follow each other/.test(x.message) ? x.message + '.' : 'That did not work. Try again.') }
    }
    if (a === 'in') signIn();
    if (a === 'out') { await db.auth.signOut(); user = null; rank.load({}); scope = 'all'; profile() }
    if (a === 'save') {
      try { apply(await call('set_profile2', { p_username: $('pName').value.trim().toLowerCase(), p_state: $('pState').value })); note('Saved.') }
      catch (x) { note(/taken|duplicate/i.test(x.message) ? 'That username is taken.' : /letters/.test(x.message) ? 'Use 3 to 16 letters, numbers or _.' : 'That did not save. Try again.') }
    }
    if (a === 'invite') {
      const url = `${location.origin}${location.pathname}?u=${encodeURIComponent(user.username)}`;
      try { if (navigator.share) await navigator.share({ text: 'Beat my Share Am score', url }); else { await navigator.clipboard.writeText(url); note('Profile link copied.') } } catch (x) {}
    }
  });
  return {
    dish: (p_level, p_dish, p_score, p_happy) => { send('submit_dish', { p_level, p_dish, p_score, p_happy }); send('mark_played') },
    share: () => send('share_bonus')
  };
})();
