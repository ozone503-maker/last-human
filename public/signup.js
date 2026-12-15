// Email list signup, added at the bottom of the home page, under the gear and the news. Posts to /api/subscribe.
(function () {
  var main = document.getElementById('shop');
  if (!main || document.querySelector('.signup')) return;
  var form = document.createElement('form');
  form.className = 'signup';
  form.noValidate = true;
  form.innerHTML =
    '<p><b>Email list</b></p>' +
    '<label class="sr" for="signup-email">Email</label>' +
    '<input id="signup-email" type="email" name="email" autocomplete="email" inputmode="email" placeholder="you@email.com" required maxlength="254"> ' +
    '<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
    '<button type="submit">Sign up</button>' +
    '<small>By signing up you agree to get LASTHUMAN emails. Unsubscribe anytime.</small>' +
    '<p class="signup-msg" role="status" aria-live="polite"></p>';
  var after = document.getElementById('clipart') || main;
  after.parentNode.insertBefore(form, after.nextSibling);
  var msg = form.querySelector('.signup-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = form.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'That email does not look right.'; return; }
    msg.textContent = 'Sending...';
    fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, website: form.website.value, source: 'store' + location.pathname })
    }).then(function (r) { return r.json(); }).then(function (d) {
      msg.textContent = d.ok ? (d.message || 'You are on the list.') : (d.error || 'That did not work. Try again later.');
      if (d.ok) form.email.value = '';
    }).catch(function () { msg.textContent = 'That did not work. Try again later.'; });
  });
})();
