/* CAANX PayLog Pro — Supabase authentication bootstrap.
   No privileged keys belong in this browser file. */
(() => {
  const config = window.CAANX_SUPABASE_CONFIG;
  const status = (message, isError = false) => {
    const el = document.getElementById('auth-message');
    if (el) { el.textContent = message; el.dataset.error = isError ? 'true' : 'false'; }
  };
  const setBusy = (busy) => {
    document.querySelectorAll('[data-auth-submit]').forEach((b) => {
      b.disabled = busy;
      b.dataset.originalLabel ||= b.textContent;
      b.textContent = busy ? 'Please wait…' : b.dataset.originalLabel;
    });
  };
  const showAuth = (visible) => {
    const panel = document.getElementById('paylog-auth');
    const shell = document.querySelector('.pl-shell');
    if (panel) panel.hidden = !visible;
    if (shell) shell.hidden = visible;
    document.body.classList.toggle('paylog-auth-required', visible);
  };
  const setUser = (user) => {
    const label = document.getElementById('auth-user-email');
    if (label) label.textContent = user?.email || '';
    const signOut = document.getElementById('auth-signout');
    if (signOut) signOut.hidden = !user;
    const shell = document.querySelector('.pl-shell');
    if (shell) shell.hidden = !user;
    const panel = document.getElementById('paylog-auth');
    if (panel) panel.hidden = !!user;
    window.dispatchEvent(new CustomEvent('caanx:auth-user', { detail: { user: user || null } }));
  };
  const boot = async () => {
    if (!config?.url || !config?.publishableKey || !window.supabase?.createClient) {
      showAuth(true);
      status('Authentication is not configured. Check the Supabase client settings.', true);
      return;
    }
    const client = window.supabase.createClient(config.url, config.publishableKey, {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
    });
    window.CAANXAuth = client;
    const form = document.getElementById('auth-form');
    const mode = document.getElementById('auth-mode');
    const submit = document.getElementById('auth-submit');
    const toggle = document.getElementById('auth-toggle');
    const password = document.getElementById('auth-password');
    const title = document.getElementById('auth-title');
    const description = document.getElementById('auth-description');
    const syncMode = () => {
      const signup = mode.value === 'signup';
      if (submit) submit.textContent = signup ? 'Create account' : 'Sign in';
      if (toggle) toggle.textContent = signup ? 'Already have an account? Sign in' : 'New to PayLog? Create an account';
      if (title) title.textContent = signup ? 'Create your PayLog account' : 'Sign in to PayLog Pro';
      if (description) description.textContent = signup ? 'Use your email address to create a secure account.' : 'Access your business workspace securely.';
    };
    toggle?.addEventListener('click', () => {
      mode.value = mode.value === 'signup' ? 'login' : 'signup';
      syncMode(); status('');
    });
    mode.value = 'login'; syncMode();
    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = document.getElementById('auth-email')?.value.trim();
      const pass = password?.value || '';
      if (!email || pass.length < 8) {
        status('Enter a valid email and a password of at least 8 characters.', true); return;
      }
      setBusy(true); status('');
      try {
        const result = mode.value === 'signup'
          ? await client.auth.signUp({ email, password: pass })
          : await client.auth.signInWithPassword({ email, password: pass });
        if (result.error) throw result.error;
        if (mode.value === 'signup' && !result.data.session) {
          status('Account created. Check your email to confirm your address, then sign in.');
        } else {
          status('Signed in successfully.');
          setUser(result.data.user);
        }
      } catch (error) {
        status(error.message || 'Authentication failed. Try again.', true);
      } finally { setBusy(false); }
    });
    document.getElementById('auth-signout')?.addEventListener('click', async () => {
      const { error } = await client.auth.signOut();
      if (error) { status(error.message, true); return; }
      setUser(null); showAuth(true); status('You have signed out.');
    });
    const { data, error } = await client.auth.getSession();
    if (error) { showAuth(true); status(error.message, true); return; }
    setUser(data.session?.user || null);
    client.auth.onAuthStateChange((_event, session) => setUser(session?.user || null));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
