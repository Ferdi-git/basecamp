/* Account (web app only, in place of Guides): who is signed in, sign out, put Basecamp on the home screen */
SETTINGS_TABS.push({
  id: 'account',
  label: 'Account',
  render() {
    const s = SB.sess,
      wait = SB.pending();
    const body = `<div class="field"><span>Signed in as</span><small style="font-size:14px">${s ? esc(s.email || 'you') : 'Not signed in'}</small></div>
    ${wait ? `<div class="field"><span>Waiting to sync</span><small>${wait} change${wait > 1 ? 's' : ''} made offline. They are sent as soon as this device is online.</small></div>` : ''}
    <div class="field"><span>New password</span><small>Forgot yours? Sign in with an emailed link, then set a new one here.</small><form class="row" data-pwform><label class="vh" for="acc-pw">New password</label><input id="acc-pw" type="password" autocomplete="new-password" minlength="8" required placeholder="8 characters or more"><button class="ghost">Set password</button></form></div>
    <div class="field"><span>Sign out</span><small>On a shared computer (like at school), sign out when you leave.${wait ? ' Changes not synced yet would be lost.' : ''}</small><div class="row"><button class="danger${MODAL.armed.signout ? ' armed' : ''}" data-signout>${MODAL.armed.signout ? 'Click again to sign out' : 'Sign out of this device'}</button></div></div>
    ${MODAL.msg ? `<p class="${MODAL.msg.startsWith('!') ? 'errmsg' : 'okmsg'}">${esc(MODAL.msg.replace(/^!/, ''))}</p>` : ''}
    <div class="field"><span>Install the app</span><small>Phone: in Safari, Share then "Add to Home Screen"; in Chrome, the menu then "Add to Home screen" or "Install app". Computer: the install icon at the right of the address bar. It then opens like an app, even offline.</small></div>`;
    return { body, foot: '' };
  },
  submit(f) {
    const pw = f.querySelector('input').value;
    if (pw.length < 8) {
      MODAL.msg = '!Use 8 characters or more.';
      renderModal();
      return;
    }
    SB.setPassword(pw).then(
      () => {
        MODAL.msg = 'Password saved.';
        renderModal();
      },
      e => {
        MODAL.msg = e.code === 'weak' ? '!Choose a stronger password.' : '!It did not go through. Try again in a moment.';
        renderModal();
      }
    );
  },
  click(b, d) {
    if ('signout' in d) {
      if (!arm('signout')) return;
      SB.signOut();
    }
  },
});
