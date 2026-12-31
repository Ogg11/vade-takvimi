// Vade Takvimi - sabah bildirimi göndericisi (GitHub Actions)
// SABİT KURAL: her ödeme için vadesinden 3, 2 ve 1 gün önce, sabah tek bir bildirim.
// Kredi / kredi kartı vadesi hafta sonu veya resmî tatile denk geliyorsa uygulama
// "önceki iş günü"nü (r) gönderir; bildirimler o tarihe göre sayılır, yani daha erken gelir.
const LEAD = [3, 2, 1];
const TZ = 'Europe/Istanbul';
const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

const utc = s => Date.parse(s + 'T00:00:00Z');
const diffDays = (a, b) => Math.round((utc(a) - utc(b)) / 864e5);
const fmt = s => { const d = new Date(utc(s)); return d.getUTCDate() + ' ' + AY[d.getUTCMonth()] + ' ' + GUN[d.getUTCDay()]; };
const todayStr = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const joinT = a => { const u = [...new Set(a)]; return u.length > 4 ? u.slice(0, 4).join(', ') + ' +' + (u.length - 4) : u.join(', '); };

// items: [{d, r, t, p}]  d = takvimdeki tarih, r = bildirim için esas alınan son ödeme günü
function plan(items, today) {
  const groups = {};
  for (const i of items || []) {
    if (i.p) continue;
    const k = diffDays(i.r || i.d, today);
    if (!LEAD.includes(k)) continue;
    const label = i.r && i.d && i.r !== i.d ? `${i.t} (tatil/hafta sonu: son iş günü ${fmt(i.r)})` : i.t;
    (groups[k] = groups[k] || []).push(label);
  }
  const lines = LEAD.slice().reverse().filter(k => groups[k]).map(k => (k === 1 ? 'Yarın' : k + ' gün sonra') + ': ' + joinT(groups[k]));
  if (!lines.length) return null;
  const n = Object.values(groups).reduce((a, g) => a + g.length, 0);
  return { title: `Vade Takvimi · ${n} yaklaşan ödeme`, body: lines.join('\n'), tag: 'vade-gunluk' };
}
module.exports = { plan, todayStr, LEAD };

if (require.main === module) {
  const admin = require('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const db = admin.firestore();
  (async () => {
    const today = todayStr();
    const snap = await db.collection('users').get();
    let sent = 0;
    for (const doc of snap.docs) {
      const u = doc.data();
      if (!u.token || !Array.isArray(u.items)) continue;
      const m = plan(u.items, today);
      if (!m) continue;
      try {
        await admin.messaging().send({ token: u.token, data: m, webpush: { headers: { Urgency: 'high', TTL: '43200' } } });
        sent++;
      } catch (e) {
        console.error('Gönderilemedi:', e.code || e.message);
        if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(e.code))
          await doc.ref.update({ token: admin.firestore.FieldValue.delete() });
      }
    }
    console.log('Tarih:', today, '| Gönderilen bildirim:', sent);
  })().catch(e => { console.error(e); process.exit(1); });
}
