// Proves de firestore.rules amb l'emulador: el que fa l'app ha de passar i el
// que no fa (camps estranys, textos enormes, llars inexistents) s'ha de rebutjar.
// S'executa amb `npm run test:rules` (cal Java per a l'emulador).
import { after, before, beforeEach, describe, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

const HOME = 'ABCD-EFGH-JKMN';
const increment = (n) => firebase.firestore.FieldValue.increment(n);
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-casa',
    firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(`households/${HOME}`).set({ createdAt: 1 }));
});

const as = (uid) => env.authenticatedContext(uid).firestore();
const home = (db, code = HOME) => db.doc(`households/${code}`);
const item = (uid) => ({ name: 'Llet', qty: '2', category: 'lacteos', done: false, doneAt: null, addedBy: 'Anna', createdAt: Date.now(), uid });

describe('llar', () => {
  test('crear i comprovar si existeix', async () => {
    const db = as('anna');
    await assertSucceeds(home(db, 'NOVA-LLAR-0000').set({ createdAt: Date.now() }));
    await assertSucceeds(home(db).get());
  });
  test('no es pot llistar ni crear amb camps estranys', async () => {
    const db = as('anna');
    await assertFails(db.collection('households').get());
    await assertFails(home(db, 'ALTRA-LLAR-0000').set({ createdAt: 1, admin: true }));
  });
  test('sense sessió no s\'hi pot entrar', async () => {
    await assertFails(home(env.unauthenticatedContext().firestore()).get());
  });
});

describe('compra', () => {
  test('el que fa l\'app passa', async () => {
    const items = home(as('anna')).collection('items');
    const ref = await assertSucceeds(items.add(item('anna')));
    await assertSucceeds(items.get());
    await assertSucceeds(ref.update({ done: true, doneAt: Date.now() }));
    await assertSucceeds(ref.update({ name: 'Llet sencera', qty: '', category: 'lacteos' }));
    await assertSucceeds(ref.delete());
    // «Desfés»: es restaura amb el mateix id i `restored`.
    await assertSucceeds(items.doc(ref.id).set({ ...item('anna'), restored: true }));
  });
  test('qualsevol de la família canvia el que ha afegit un altre', async () => {
    const ref = await home(as('anna')).collection('items').add(item('anna'));
    await assertSucceeds(home(as('bea')).collection('items').doc(ref.id).update({ done: true, doneAt: 1 }));
  });
  test('es rebutja el que l\'app no fa', async () => {
    const items = home(as('anna')).collection('items');
    await assertFails(items.add({ ...item('anna'), name: '' }));
    await assertFails(items.add({ ...item('anna'), name: 'x'.repeat(81) }));
    await assertFails(items.add({ ...item('anna'), qty: 'x'.repeat(5000) }));
    await assertFails(items.add({ ...item('anna'), done: 'sí' }));
    await assertFails(items.add({ ...item('anna'), extra: 'x' }));
    const ref = await items.add(item('anna'));
    await assertFails(ref.update({ extra: 'x' }));
  });
  test('una llar que no existeix no es pot fer servir', async () => {
    await assertFails(home(as('anna'), 'NO-EXISTEIX').collection('items').add(item('anna')));
    await assertFails(home(as('anna'), 'NO-EXISTEIX').collection('items').get());
  });
  test('un document antic amb camps que ja no es fan servir es pot continuar marcant', async () => {
    await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(`households/${HOME}/items/vell`).set({ name: 'Pa', done: false, vell: 1 }));
    await assertSucceeds(home(as('anna')).collection('items').doc('vell').update({ done: true, doneAt: 1 }));
  });
});

describe('historial', () => {
  test('recordar, comptar i ajornar', async () => {
    const ref = home(as('anna')).collection('history').doc('llet');
    await assertSucceeds(ref.set({ name: 'Llet', category: 'lacteos', dates: [1, 2, 3], count: increment(1), lastAt: Date.now() }, { merge: true }));
    await assertSucceeds(ref.set({ name: 'Llet', category: 'lacteos', count: increment(1), lastAt: Date.now() }, { merge: true }));
    await assertSucceeds(ref.set({ name: 'Llet', category: 'lacteos', snoozedUntil: Date.now(), count: increment(0), lastAt: Date.now() }, { merge: true }));
  });
  test('es rebutja una llista de dates enorme o un comptador de text', async () => {
    const ref = home(as('anna')).collection('history').doc('llet');
    await assertFails(ref.set({ name: 'Llet', dates: Array.from({ length: 50 }, (_, i) => i), count: 1, lastAt: 1 }));
    await assertFails(ref.set({ name: 'Llet', count: 'molts', lastAt: 1 }));
  });
});

describe('per a casa', () => {
  const wish = { name: 'Tele', note: '', priority: 'mitjana', order: Date.now(), done: false, doneAt: null, addedBy: 'Anna', createdAt: Date.now(), uid: 'anna' };
  test('afegir, arrossegar, marcar i netejar', async () => {
    const wishes = home(as('anna')).collection('wishes');
    const ref = await assertSucceeds(wishes.add(wish));
    await assertSucceeds(ref.update({ priority: 'alta', order: 1.5 }));
    await assertSucceeds(ref.update({ name: 'Tele nova', note: 'IKEA', priority: 'baixa' }));
    await assertSucceeds(ref.update({ done: true, doneAt: 1 }));
    await assertSucceeds(ref.delete());
  });
  test('prioritat desconeguda o nota massa llarga', async () => {
    const wishes = home(as('anna')).collection('wishes');
    await assertFails(wishes.add({ ...wish, priority: 'urgentíssima' }));
    await assertFails(wishes.add({ ...wish, note: 'x'.repeat(141) }));
  });
});

describe('Nadal', () => {
  const gift = { name: 'Llibre', link: '', photo: '', addedBy: 'Anna', createdAt: 1, uid: 'anna' };
  test('cadascú només toca els seus regals', async () => {
    const ref = await assertSucceeds(home(as('anna')).collection('gifts').add(gift));
    await assertSucceeds(home(as('bea')).collection('gifts').get());
    await assertFails(home(as('bea')).collection('gifts').doc(ref.id).update({ name: 'Meu' }));
    await assertFails(home(as('bea')).collection('gifts').add(gift));
    await assertSucceeds(home(as('anna')).collection('gifts').doc(ref.id).update({ name: 'Llibre 2', link: 'https://a.cat', photo: '' }));
  });
  test('foto gran a part: només el dueny, en el mateix lot que el regal', async () => {
    const db = as('anna');
    const ref = await home(db).collection('gifts').add({ ...gift, photo: 'data:image/jpeg;base64,vella' });
    const photo = ref.collection('photo').doc('full');
    // Migració o foto nova: miniatura al regal, foto gran a part, `photo` fora.
    const batch = db.batch();
    batch.update(ref, { thumb: 'data:image/jpeg;base64,petita', photo: firebase.firestore.FieldValue.delete() });
    batch.set(photo, { data: 'data:image/jpeg;base64,gran' });
    await assertSucceeds(batch.commit());
    await assertSucceeds(home(as('bea')).collection('gifts').doc(ref.id).collection('photo').doc('full').get());
    await assertFails(home(as('bea')).collection('gifts').doc(ref.id).collection('photo').doc('full').set({ data: 'x' }));
    await assertFails(photo.set({ data: 'x', extra: 1 }));
    await assertFails(ref.collection('photo').doc('altra').set({ data: 'x' }));
    await assertFails(ref.update({ thumb: 'x'.repeat(60001) }));
    // Eliminar i desfer: regal i foto junts.
    const remove = db.batch();
    remove.delete(ref);
    remove.delete(photo);
    await assertSucceeds(remove.commit());
    const undo = db.batch();
    undo.set(ref, { ...gift, thumb: 'data:image/jpeg;base64,petita' });
    undo.set(photo, { data: 'data:image/jpeg;base64,gran' });
    await assertSucceeds(undo.commit());
  });
  test('membres', async () => {
    await assertSucceeds(home(as('anna')).collection('members').doc('anna').set({ name: 'Anna', updatedAt: 1 }));
    await assertFails(home(as('anna')).collection('members').doc('bea').set({ name: 'Bea', updatedAt: 1 }));
    await assertFails(home(as('anna')).collection('members').doc('anna').set({ name: 'x'.repeat(41), updatedAt: 1 }));
    await assertSucceeds(home(as('anna')).collection('members').doc('anna').delete());
  });
});

describe('tasques', () => {
  const chore = { name: 'Estendre la roba', points: 3, day: '2026-12-15', emoji: '👕', thumb: '', addedBy: 'Anna', createdAt: 1, uid: 'anna' };
  test('tothom les veu, però cadascú només apunta i toca les seves', async () => {
    const ref = await assertSucceeds(home(as('anna')).collection('chores').add(chore));
    await assertSucceeds(home(as('bea')).collection('chores').get());
    await assertFails(home(as('bea')).collection('chores').add(chore));
    await assertFails(home(as('bea')).collection('chores').doc(ref.id).update({ points: 8 }));
    await assertFails(home(as('bea')).collection('chores').doc(ref.id).delete());
    await assertFails(home(as('anna')).collection('chores').doc(ref.id).update({ uid: 'bea' }));
    await assertSucceeds(home(as('anna')).collection('chores').doc(ref.id).update({ name: 'Plegar la roba', points: 3, day: '2026-12-14' }));
    await assertSucceeds(home(as('anna')).collection('chores').doc(ref.id).delete());
  });
  test('punts, dia i camps vàlids', async () => {
    const chores = home(as('anna')).collection('chores');
    await assertFails(chores.add({ ...chore, points: 0 }));
    await assertFails(chores.add({ ...chore, points: 21 }));
    await assertFails(chores.add({ ...chore, points: 2.5 }));
    await assertFails(chores.add({ ...chore, day: 'avui' }));
    await assertFails(chores.add({ ...chore, admin: true }));
    await assertFails(chores.add({ ...chore, thumb: 'x'.repeat(60001) }));
    await assertFails(home(as('anna'), 'NO-EXISTEIX').collection('chores').add(chore));
  });
  test('foto gran a part: només el dueny, en el mateix lot', async () => {
    const db = as('anna');
    const ref = home(db).collection('chores').doc();
    const photo = ref.collection('photo').doc('full');
    const batch = db.batch();
    batch.set(ref, { ...chore, thumb: 'data:image/jpeg;base64,petita' });
    batch.set(photo, { data: 'data:image/jpeg;base64,gran' });
    await assertSucceeds(batch.commit());
    const beaPhoto = home(as('bea')).collection('chores').doc(ref.id).collection('photo').doc('full');
    await assertSucceeds(beaPhoto.get());
    await assertFails(beaPhoto.set({ data: 'x' }));
    await assertFails(beaPhoto.delete());
    await assertFails(ref.collection('photo').doc('altra').set({ data: 'x' }));
    const remove = db.batch();
    remove.delete(ref);
    remove.delete(photo);
    await assertSucceeds(remove.commit());
  });
});

describe('avisos', () => {
  test('cada dispositiu desa el seu token i ningú els llegeix', async () => {
    const devices = home(as('anna')).collection('devices');
    await assertSucceeds(devices.doc('anna').set({ token: 't', name: 'Anna', updatedAt: 1 }));
    await assertFails(devices.doc('bea').set({ token: 't', name: 'Bea', updatedAt: 1 }));
    await assertFails(devices.doc('anna').get());
    await assertFails(devices.doc('anna').set({ token: 'x'.repeat(5000), name: 'Anna', updatedAt: 1 }));
  });
});

describe('comptes i finances', () => {
  test('el perfil i les finances només són del seu compte', async () => {
    const db = as('anna');
    await assertSucceeds(db.doc('users/anna').set({ name: 'Anna', home: HOME, updatedAt: 1 }, { merge: true }));
    await assertFails(as('bea').doc('users/anna').get());
    const movement = { section: 'menjar', name: 'Mercadona', amount: 1250, date: '2026-11-26', type: 'out', category: 'menjar', createdAt: 1 };
    await assertSucceeds(db.collection('users/anna/movements').add(movement));
    await assertFails(as('bea').collection('users/anna/movements').get());
    await assertFails(db.collection('users/anna/movements').add({ ...movement, amount: 12.5 }));
  });
});

describe('Apple Pay', () => {
  const TOKEN = 'Abcdefghijklmnopqrstuvwxyz012345';
  const payment = { amount: '12,34 €', merchant: 'Mercadona', date: '2026-12-02T10:15:00+01:00' };
  const payments = (db, token = TOKEN) => db.collection(`applePay/${token}/payments`);
  beforeEach(async () => {
    await assertSucceeds(as('anna').doc(`applePay/${TOKEN}`).set({ uid: 'anna', createdAt: 1 }));
  });

  test("l'Atajo, sense sessió, deixa pagaments amb l'enllaç bo", async () => {
    const shortcut = env.unauthenticatedContext().firestore();
    await assertSucceeds(payments(shortcut).add(payment));
    await assertFails(payments(shortcut, 'NoExisteixNoExisteixNoExisteix00').add(payment));
    await assertFails(payments(shortcut).add({ ...payment, admin: true }));
    await assertFails(payments(shortcut).add({ ...payment, merchant: 'x'.repeat(500) }));
    await assertFails(payments(shortcut).get());
  });
  test('només el dueny llegeix el token i els pagaments i els passa a Finances', async () => {
    const shortcut = env.unauthenticatedContext().firestore();
    const ref = await payments(shortcut).add(payment);
    const db = as('anna');
    await assertSucceeds(db.collection('applePay').where('uid', '==', 'anna').get());
    await assertSucceeds(payments(db).get());
    const batch = db.batch();
    batch.set(db.doc(`users/anna/movements/ap-${ref.id}`), {
      section: 'menjar', name: 'Mercadona', amount: 1234, date: '2026-12-02', type: 'out', category: 'menjar', note: 'Apple Pay', createdAt: 1,
    });
    batch.delete(payments(db).doc(ref.id));
    batch.set(db.doc('users/anna/merchants/mercadona'), { section: 'menjar', name: 'Mercadona' });
    await assertSucceeds(batch.commit());

    const bea = as('bea');
    await assertFails(bea.collection('applePay').where('uid', '==', 'anna').get());
    await assertFails(bea.doc(`applePay/${TOKEN}`).get());
    await assertFails(payments(bea).get());
    await assertFails(bea.doc('users/anna/merchants/mercadona').get());
    await assertFails(bea.doc('applePay/TokenDeLaBeaQueEsDeLAnna0000000').set({ uid: 'anna', createdAt: 1 }));
    await assertFails(db.doc('users/anna/merchants/x').set({ section: 'ingressos', name: 'X' }));
  });
  test("fer un enllaç nou esborra l'antic", async () => {
    const db = as('anna');
    await assertSucceeds(db.doc(`applePay/${TOKEN}`).delete());
    await assertFails(payments(env.unauthenticatedContext().firestore()).add(payment));
    await assertFails(db.doc('applePay/curt').set({ uid: 'anna', createdAt: 1 }));
  });
});
