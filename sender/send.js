const admin = require('firebase-admin');
const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
const today = fmt.format(new Date());
const addDay = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tomorrow = addDay(today, 1);
const join = a => { const u = [...new Set(a)]; return u.length > 3 ? u.slice(0, 3).join(', ') + ' +' + (u.length - 3) : u.join(', '); };

(async () => {
  const snap = await db.collection('users').get();
  let sent = 0;
  for (const doc of snap.docs) {
    const u = doc.data();
    if (!u.token || !Array.isArray(u.items)) continue;
    const open = u.items.filter(i => !i.p);
    const g = {
      'Bugün vadesi var': open.filter(i => i.d === today).map(i => i.t),
      'Yarın vadesi var': open.filter(i => i.d === tomorrow).map(i => i.t),
      'Vadesi geçmiş, ödenmemiş': open.filter(i => i.d < today && i.d >= addDay(today, -3)).map(i => i.t),
    };
    for (const [title, list] of Object.entries(g)) {
      if (!list.length) continue;
      try {
        await admin.messaging().send({
          token: u.token,
          data: { title, body: join(list), tag: 'vade-' + title },
          webpush: { headers: { Urgency: 'high', TTL: '43200' } },
        });
        sent++;
      } catch (e) {
        console.error('Gönderilemedi:', e.code || e.message);
        if (e.code === 'messaging/registration-token-not-registered' || e.code === 'messaging/invalid-registration-token') {
          await doc.ref.update({ token: admin.firestore.FieldValue.delete() });
        }
      }
    }
  }
  console.log('Tarih:', today, '| Gönderilen bildirim:', sent);
})().catch(e => { console.error(e); process.exit(1); });
