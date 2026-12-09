/* ---------- Small helpers ---------- */
/* true in the standalone web app (node build.js --web, src/web/), false in the Claude artifact */
const IS_WEB = typeof window !== 'undefined' && !!window.BC_WEB;
const $ = id => document.getElementById(id);
const esc = t =>
  String(t == null ? '' : t).replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  );
const fmt = n => Math.round(n).toLocaleString('en-US');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
const DAY = 86400000;
const dayStart = t => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const daysBetween = (a, b) => Math.round((dayStart(b) - dayStart(a)) / DAY);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const fmtDate = t => {
  if (!t) return '';
  const d = new Date(t),
    n = new Date();
  return d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== n.getFullYear() ? ' ' + d.getFullYear() : '');
};
const isoDay = t => {
  const d = new Date(t);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
const longDate = t => {
  const d = new Date(t);
  return WD[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
};
const ago = t => {
  const d = daysBetween(t, Date.now());
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago';
};
const plural = (n, w, p) => n + ' ' + (n === 1 ? w : p || w + 's');
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
const safeUrl = u => {
  u = String(u || '').trim();
  return /^https:\/\/[^\s<>"']+$/i.test(u) ? u : '';
};
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Safe Markdown for the guide's answers: escape first, then add a small set of tags. */
function md(src) {
  const blocks = [];
  let t = String(src || '').replace(/\r/g, '');
  t = t.replace(/```[\w+-]*\n?([\s\S]*?)(```|$)/g, (m, code) => {
    blocks.push('<pre><code>' + esc(code.replace(/\n$/, '')) + '</code></pre>');
    return '\u0000' + (blocks.length - 1) + '\u0000';
  });
  const inline = s => {
    const codes = [];
    s = esc(s).replace(/`([^`]+)`/g, (m, c) => {
      codes.push('<code>' + c + '</code>');
      return '\u0001' + (codes.length - 1) + '\u0001';
    });
    s = s.replace(
      /\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g,
      (m, a, u) => '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + a + '</a>'
    );
    s = s.replace(
      /(^|[\s(])(https:\/\/[^\s<)]+[^\s<).,;:!?])/g,
      (m, p, u) => p + '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>'
    );
    s = s
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>');
    return s.replace(/\u0001(\d+)\u0001/g, (m, i) => codes[+i]);
  };
  const out = [];
  let list = null,
    para = [];
  const flushP = () => {
    if (para.length) {
      out.push('<p>' + para.join('<br>') + '</p>');
      para = [];
    }
  };
  const closeL = () => {
    if (list) {
      out.push('</' + list + '>');
      list = null;
    }
  };
  for (const raw of t.split('\n')) {
    const line = raw.trimEnd();
    let m;
    if (/^\u0000\d+\u0000$/.test(line.trim())) {
      flushP();
      closeL();
      out.push(line.trim());
      continue;
    }
    if ((m = line.match(/^\s*[-*\u2022]\s+(.*)$/))) {
      flushP();
      if (list !== 'ul') {
        closeL();
        out.push('<ul>');
        list = 'ul';
      }
      out.push('<li>' + inline(m[1]) + '</li>');
      continue;
    }
    if ((m = line.match(/^\s*(\d+)[.)]\s+(.*)$/))) {
      flushP();
      if (list !== 'ol') {
        closeL();
        out.push('<ol start="' + +m[1] + '">');
        list = 'ol';
      }
      out.push('<li>' + inline(m[2]) + '</li>');
      continue;
    }
    if ((m = line.match(/^#{1,6}\s+(.*)$/))) {
      flushP();
      closeL();
      out.push('<p class="mh">' + inline(m[1]) + '</p>');
      continue;
    }
    if (!line.trim()) {
      flushP();
      closeL();
      continue;
    }
    closeL();
    para.push(inline(line));
  }
  flushP();
  closeL();
  return out.join('').replace(/\u0000(\d+)\u0000/g, (m, i) => blocks[+i]);
}
