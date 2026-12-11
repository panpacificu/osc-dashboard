// PUBLIC configuration. Keep SECRET/service_role/bridge keys OUT of GitHub.
window.OSC_V2_CONFIG = {
  SUPABASE_URL: 'https://gqhgfhvljjvgvvjeeisz.supabase.co',
  PUBLISHABLE_KEY: 'sb_publishable_EqtVIywb8Ek1gAM8FnrH4Q_YGgUkLEj',
  EDGE_FUNCTION_NAME: 'osc-api',
  APP_VERSION: 'v2.0.19-brand-and-chat',
};
// Install one global UI layer for all existing OSC Workspace v2 pages.
// Keeps the current dashboards, projects, statistics, archived pages and modules intact.
(() => {
  const script = document.createElement('script');
  script.src = 'osc-brand-v219.js?v=2.0.19';
  script.defer = true;
  document.head.append(script);
})();
