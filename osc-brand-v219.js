/* OSC v2.0.19 — global brand enhancement. No Supabase requests or private configuration. */
(() => {
  const ROOT = 'assets/';
  const injectStyles = () => {
    if (document.querySelector('link[data-osc-polish]')) return;
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'osc-polish-v219.css?v=2.0.19';
    css.setAttribute('data-osc-polish', '');
    document.head.append(css);
  };
  const brandNav = () => {
    document.querySelectorAll('.oh-logo, .mast .logo').forEach(el => {
      if (el.dataset.oscBrand === 'true') return;
      el.dataset.oscBrand = 'true';
      const img = document.createElement('img');
      img.src = ROOT + 'pu-brandmark.webp';
      img.alt = '';
      img.decoding = 'async';
      img.className = 'osc-nav-brand-img';
      el.replaceChildren(img);
      el.setAttribute('aria-hidden', 'true');
      el.title = 'Panpacific University';
    });
  };
  const decorateOverlay = () => {
    const overlay = document.getElementById('v2authOverlay');
    const card = overlay?.querySelector('.login-card');
    if (!overlay || !card) return;
    const title = card.querySelector('h1')?.textContent?.trim().toLowerCase() || '';
    const loading = title === 'opening workspace';
    card.classList.toggle('osc-brand-loading', loading);
    overlay.classList.toggle('osc-brand-loading-overlay', loading);
    if (loading && !card.querySelector('.osc-loading-emblem')) {
      const wrap = document.createElement('div');
      wrap.className = 'osc-loading-emblem';
      wrap.setAttribute('role', 'img');
      wrap.setAttribute('aria-label', 'Connecting to OSC Workspace');
      const img = document.createElement('img');
      img.src = ROOT + 'pu-logo.webp';
      img.alt = '';
      img.decoding = 'async';
      wrap.append(img);
      card.prepend(wrap);
    }
  };
  const boot = () => {
    injectStyles();
    brandNav();
    decorateOverlay();
    const overlay = document.getElementById('v2authOverlay');
    if (overlay) {
      const observer = new MutationObserver(() => decorateOverlay());
      observer.observe(overlay, {childList:true, subtree:false});
    }
  };
  injectStyles();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once:true});
  else boot();
})();
