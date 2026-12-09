/* Settings document: idle days before obstacles block, chat links, intro seen. */
function S() {
  const s = Store.get('settings') || {};
  return {
    idle: clamp(+s.idle || 7, 2, 60),
    links: s.links && typeof s.links === 'object' ? s.links : {},
    seen: !!s.seen,
    home: THEMES[s.home] ? s.home : 'dawndark',
  };
}
const LIMIT = () => S().idle;
function putSettings(patch) {
  const s = clone(Store.get('settings') || {});
  Object.assign(s, patch);
  Store.put('settings', s);
}
