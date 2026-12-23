// يفك روابط خرائط جوجل المختصرة (maps.app.goo.gl) ويرجع الإحداثيات. للمستخدمين المسجلين فقط.
const SB = 'https://ezsvjpcebjozkisrjuuq.supabase.co';
const KEY = 'sb_publishable_WUIXbAqwiWRtcADQ2_dsqg_yKlNWNws';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
const okHost = h => h === 'maps.app.goo.gl' || h === 'goo.gl' || h === 'g.co' || /(^|\.)google\.[a-z.]+$/.test(h);

function inSA(a, b) { return a >= 15 && a <= 33 && b >= 33 && b <= 57; }
function coords(t) {
  t = String(t || '');
  const raw = t;
  try { t = decodeURIComponent(t); } catch (e) {}
  const pats = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/,
    /[?&](?:q|ll|query|destination|daddr|saddr|origin)=\+?(-?\d+\.\d+)\s*,\s*\+?(-?\d+\.\d+)/,
    /\/place\/\+?(-?\d+\.\d+),\+?(-?\d+\.\d+)/,
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&]center=\+?(-?\d+\.\d+)\s*,\s*\+?(-?\d+\.\d+)/,
  ];
  for (const re of pats) {
    const m = re.exec(t);
    if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180) return { lat: +m[1], lng: +m[2] };
  }
  // صيغ مخفية داخل صفحة جوجل (ترميز \u003d و%2C و&amp;)
  const m1 = /(?:center|ll|q)(?:=|\\u003d)(-?\d+\.\d+)(?:,|%2C|\\u002c)(-?\d+\.\d+)/i.exec(raw);
  if (m1 && Math.abs(+m1[1]) <= 90 && Math.abs(+m1[2]) <= 180) return { lat: +m1[1], lng: +m1[2] };
  const m2 = /\[\[\[-?\d+(?:\.\d+)?,(-?\d+\.\d+),(-?\d+\.\d+)\]/.exec(raw); // APP_INITIALIZATION_STATE: خط الطول ثم العرض
  if (m2 && inSA(+m2[2], +m2[1])) return { lat: +m2[2], lng: +m2[1] };
  return null;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.query && req.query.ping) return res.status(200).json({ ok: true, node: process.version });
  try {
    const tok = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!tok) return res.status(401).json({ error: 'سجّل الدخول أولاً' });
    const who = await fetch(SB + '/auth/v1/user', { headers: { apikey: KEY, Authorization: 'Bearer ' + tok }, signal: AbortSignal.timeout(5000) });
    if (!who.ok) return res.status(401).json({ error: 'سجّل الدخول أولاً' });

    let u;
    try { u = new URL(String((req.query && req.query.u) || '')); } catch (e) { return res.status(400).json({ error: 'رابط غير صحيح' }); }

    for (let i = 0; i < 6; i++) {
      if (u.protocol !== 'https:' || !okHost(u.hostname)) return res.status(400).json({ error: 'الرابط ليس من خرائط جوجل' });
      if (/^consent\./.test(u.hostname) && u.searchParams.get('continue')) { u = new URL(u.searchParams.get('continue')); continue; }
      const c = coords(u.href);
      if (c) return res.status(200).json({ ...c, url: u.href });
      const r = await fetch(u.href, { redirect: 'manual', headers: { 'User-Agent': UA, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(7000) });
      const loc = r.headers.get('location');
      if (r.status >= 300 && r.status < 400 && loc) { u = new URL(loc, u); continue; }
      const c2 = coords(await r.text());
      if (c2) return res.status(200).json({ ...c2, url: u.href });
      break;
    }
    return res.status(422).json({ error: 'ما لقيت إحداثيات في هذا الرابط' });
  } catch (e) {
    return res.status(502).json({ error: 'تعذر فك الرابط المختصر' });
  }
};
module.exports.coords = coords;
