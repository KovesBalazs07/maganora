const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
require('dotenv').config({ quiet: true });
if (
    !/^mentora_test_[a-f0-9]+$/.test(process.env.DB_NAME || '') ||
    !['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST || '')
)
    throw new Error('Csak elkülönített helyi tesztadatbázison futtatható.');
const db = require('../db');
const root = path.join(__dirname, '..');
const uid = Date.now() + '-' + Math.random().toString(36).slice(2);
const emails = ['tanar', 'masik', 'diak'].map((x) => `media-${x}-${uid}@example.invalid`);
const password = 'TesztJelszo123';
const base = 'http://127.0.0.1:31881';
const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL+QAAAAASUVORK5CYII=',
    'base64',
);
const mp4header = Buffer.from('000000186674797069736f6d0000020069736f6d69736f32', 'hex');
let server, dir;
async function start() {
    server = spawn(process.execPath, ['index.js'], {
        cwd: root,
        env: { ...process.env, PORT: '31881', MEDIA_DIR: dir },
        stdio: 'ignore',
    });
    for (let i = 0; i < 60; i++) {
        try {
            const r = await fetch(base + '/api/health');
            if (r.ok) return;
        } catch {}
        await new Promise((r) => setTimeout(r, 200));
    }
    throw Error('A tesztszerver nem indult el.');
}
async function stop() {
    if (!server) return;
    const s = server;
    server = null;
    await new Promise((resolve) => {
        s.once('exit', resolve);
        s.kill();
        setTimeout(resolve, 3000).unref();
    });
}
async function req(url, method = 'GET', body, cookie, headers = {}) {
    if (url === '/api/auth/regisztracio' && body?.szerepkor === 'tanar') {
        const form = new FormData();
        for (const [key, value] of Object.entries(body))
            form.append(key, Array.isArray(value) ? JSON.stringify(value) : value);
        const image = new Blob([png], { type: 'image/png' });
        form.append('igazolvany', image, 'igazolvany.png');
        form.append('vegzettseg', image, 'vegzettseg.png');
        body = form;
    }
    const r = await fetch(base + url, {
        method,
        headers: {
            ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
            ...(cookie ? { Cookie: cookie } : {}),
            ...headers,
        },
        ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
    });
    const type = r.headers.get('content-type') || '';
    return {
        status: r.status,
        body: type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()),
        cookie: r.headers.get('set-cookie')?.split(';')[0],
        headers: r.headers,
    };
}
function file(data, name = 'teszt.png', extra = {}) {
    const form = new FormData();
    for (const [k, v] of Object.entries(extra)) form.append(k, v);
    form.append('fajl', new Blob([data]), name);
    return form;
}
test('Média, jogosultság és foglalás integrációja', { timeout: 120000 }, async () => {
    try {
        dir = await fs.mkdtemp(path.join(os.tmpdir(), 'maganora-media-test-'));
        await start();
        const cookies = [];
        for (let i = 0; i < 3; i++) {
            const role = i === 2 ? 'diak' : 'tanar';
            let r = await req('/api/auth/regisztracio', 'POST', {
                nev: 'Média Teszt ' + i,
                email: emails[i],
                jelszo: password,
                szerepkor: role,
                tantargy: ['angol'],
                ...(role === 'tanar'
                    ? { tapasztalat_leiras: 'Teszttapasztalat' }
                    : { tanulasi_cel: ['erettsegi'] }),
            });
            assert.equal(r.status, 201, JSON.stringify(r.body));
            if (role === 'tanar')
                execFileSync(
                    process.execPath,
                    ['jelentkezes-operator.js', 'approve', String(r.body.data.id)],
                    { cwd: root, env: { ...process.env, MENTORA_LOCAL_REVIEW: '1' }, stdio: 'pipe' },
                );
            r = await req('/api/auth/bejelentkezes', 'POST', { email: emails[i], jelszo: password });
            assert.equal(r.status, 200);
            cookies.push(r.cookie);
        }
        for (const endpoint of ['diak', 'tanar', 'idopont', 'ertekeles'])
            for (const cookie of [null, ...cookies])
                for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
                    const r = await req(
                        '/api/' + endpoint + (method === 'PUT' || method === 'DELETE' ? '/1' : ''),
                        method,
                        method === 'POST' || method === 'PUT' ? {} : null,
                        cookie,
                    );
                    assert.equal(r.status, 410, `${endpoint} ${method}`);
                }
        let r = await req('/api/auth/media/profilkep', 'POST', file(png));
        assert.equal(r.status, 401);
        r = await req('/api/auth/media/profilkep', 'POST', file(png), cookies[2]);
        assert.equal(r.status, 403);
        const p = {
            megjelenitett_nev: 'Média Tanár',
            rovid_bemutatkozas: 'Rövid.',
            bemutatkozas: 'Bemutatkozás.',
            tantargyak: ['angol'],
            tapasztalat: 4,
            oradij: 5000,
            forma: 'online',
            varos: '',
            celcsoportok: ['felnott'],
            modszerek: 'Gyakorlás.',
            celok: ['vizsga'],
            publikus: false,
        };
        r = await req('/api/auth/tanari-profil', 'PUT', p, cookies[0]);
        assert.equal(r.status, 200);
        const tanarId = r.body.data.tanar_id;
        r = await req(
            '/api/auth/tanari-profil',
            'PUT',
            { ...p, bemutatkozas: '', modszerek: '' },
            cookies[0],
        );
        assert.equal(r.status, 200);
        r = await req('/api/auth/tanari-profil', 'GET', null, cookies[0]);
        assert.equal(r.body.data.bemutatkozas, '');
        assert.equal(r.body.data.modszerek, '');
        r = await req(
            '/api/auth/media/profilkep',
            'POST',
            file(Buffer.from('nem kép'), 'proba.jpg'),
            cookies[0],
        );
        assert.equal(r.status, 400);
        r = await req(
            '/api/auth/media/profilkep',
            'POST',
            file(Buffer.alloc(5 * 1024 * 1024 + 1)),
            cookies[0],
        );
        assert.equal(r.status, 400);
        r = await req('/api/auth/media/profilkep', 'POST', file(png), cookies[0]);
        assert.equal(r.status, 201, JSON.stringify(r.body));
        const pic = r.body.data.id;
        assert.equal((await req('/api/media/' + pic)).status, 404);
        assert.equal((await req('/api/auth/media/' + pic, 'GET', null, cookies[1])).status, 404);
        assert.equal((await req('/api/auth/media/' + pic, 'DELETE', null, cookies[1])).status, 404);
        assert.equal((await req('/api/auth/media/' + pic, 'GET', null, cookies[0])).status, 200);
        r = await req('/api/auth/media/profilkep', 'POST', file(png), cookies[0]);
        assert.equal(r.status, 201);
        assert.equal((await req('/api/auth/media/' + pic, 'GET', null, cookies[0])).status, 404);
        const pic2 = r.body.data.id;
        r = await req('/api/auth/media/video', 'POST', file(mp4header, 'x.mp4'), cookies[0]);
        assert.equal(r.status, 201);
        const vid0 = r.body.data.id;
        r = await req('/api/auth/media/video', 'POST', file(mp4header, 'x.mp4'), cookies[0]);
        assert.equal(r.status, 201);
        const vid = r.body.data.id;
        assert.equal((await req('/api/auth/media/' + vid0, 'GET', null, cookies[0])).status, 404);
        r = await req(
            '/api/auth/media/oklevel',
            'POST',
            file(png, 'x.png', { cim: 'Bizonyítvány' }),
            cookies[0],
        );
        assert.equal(r.status, 400);
        const docs = [];
        for (let i = 0; i < 10; i++) {
            r = await req(
                '/api/auth/media/oklevel',
                'POST',
                file(png, 'x.png', { cim: 'Oklevél ' + i, jovahagyas: 'true' }),
                cookies[0],
            );
            assert.equal(r.status, 201);
            docs.push(r.body.data.id);
        }
        r = await req(
            '/api/auth/media/oklevel',
            'POST',
            file(png, 'x.png', { cim: 'Tizenegyedik', jovahagyas: 'true' }),
            cookies[0],
        );
        assert.equal(r.status, 400);
        r = await req(
            '/api/auth/media/' + docs[0],
            'PUT',
            { cim: 'Új cím', leiras: 'Leírás', sorrend: 2 },
            cookies[0],
        );
        assert.equal(r.status, 200);
        r = await req('/api/auth/tanari-profil', 'PUT', { ...p, publikus: true }, cookies[0]);
        assert.equal(r.status, 200);
        r = await req('/api/auth/beszelgetesek', 'POST', { tanar_id: tanarId });
        assert.equal(r.status, 401);
        r = await req('/api/auth/beszelgetesek', 'POST', { tanar_id: tanarId }, cookies[0]);
        assert.equal(r.status, 403);
        r = await req('/api/auth/beszelgetesek', 'POST', { tanar_id: tanarId }, cookies[2]);
        assert.equal(r.status, 200);
        const chatId = r.body.data.id;
        r = await req('/api/auth/beszelgetesek', 'POST', { tanar_id: tanarId }, cookies[2]);
        assert.equal(r.body.data.id, chatId);
        r = await req(`/api/auth/beszelgetesek/${chatId}/uzenetek`, 'POST', { szoveg: 'Szia!' }, cookies[2]);
        assert.equal(r.status, 201);
        r = await req(
            `/api/auth/beszelgetesek/${chatId}/uzenetek`,
            'POST',
            { szoveg: 'Szia, miben segíthetek?' },
            cookies[0],
        );
        assert.equal(r.status, 201);
        r = await req(`/api/auth/beszelgetesek/${chatId}/uzenetek`, 'GET', null, cookies[0]);
        assert.equal(r.status, 200);
        assert.equal(r.body.data.length, 2);
        r = await req(`/api/auth/beszelgetesek/${chatId}/uzenetek`, 'GET', null, cookies[1]);
        assert.equal(r.status, 404);
        r = await req(
            `/api/auth/beszelgetesek/${chatId}/uzenetek`,
            'POST',
            { szoveg: 'Idegen üzenet' },
            cookies[1],
        );
        assert.equal(r.status, 404);
        r = await req(`/api/auth/beszelgetesek/${chatId}/uzenetek`, 'POST', { szoveg: '  ' }, cookies[0]);
        assert.equal(r.status, 400);
        r = await req('/api/tanarok/' + tanarId);
        assert.equal(r.status, 200);
        assert.equal(r.body.data.profilkep_id, pic2);
        assert.equal(r.body.data.email, undefined);
        r = await req('/api/tanarok/' + tanarId + '/media');
        assert.equal(r.status, 200);
        assert.equal(r.body.data.filter((x) => x.tipus === 'oklevel').length, 10);
        assert.ok(r.body.data.some((x) => x.cim === 'Új cím'));
        assert.deepEqual(Object.keys(r.body.data[0]).sort(), ['cim', 'id', 'leiras', 'sorrend', 'tipus']);
        r = await req('/api/auth/media', 'GET', null, cookies[0]);
        assert.equal(r.status, 200);
        assert.deepEqual(Object.keys(r.body.data[0]).sort(), ['cim', 'id', 'leiras', 'sorrend', 'tipus']);
        r = await req('/api/media/' + vid, 'GET', null, null, { Range: 'bytes=0-7' });
        assert.equal(r.status, 206);
        assert.equal(r.body.length, 8);
        await stop();
        await start();
        assert.equal((await req('/api/media/' + pic2)).status, 200);
        r = await req(
            '/api/auth/naptar/idopont',
            'POST',
            {
                datum: '2099-08-14',
                kezdete: '10:00',
                vege: '11:00',
                tipus: 'online',
                tantargy: 'angol',
                celok: ['vizsga'],
            },
            cookies[0],
        );
        assert.equal(r.status, 201, JSON.stringify(r.body));
        const elsoIdopont = r.body.data.id;
        r = await req('/api/auth/naptar/foglalas', 'POST', { id: elsoIdopont }, cookies[2]);
        assert.equal(r.status, 200);
        r = await req(
            '/api/auth/naptar/idopont',
            'POST',
            {
                datum: '2099-08-15',
                kezdete: '10:00',
                vege: '11:00',
                tipus: 'online',
                tantargy: 'angol',
                celok: ['vizsga'],
            },
            cookies[1],
        );
        assert.equal(r.status, 201);
        const masikIdopont = r.body.data.id;
        r = await req('/api/auth/naptar?tol=2099-08-15&ig=2099-08-15', 'GET', null, cookies[2]);
        const masikTanarId = r.body.data.idopontok.find((x) => x.id === masikIdopont).tanar_id;
        assert.equal(r.body.data.idopontok.find((x) => x.id === masikIdopont).tanarnak_van_fiokja, 1);
        r = await req('/api/auth/beszelgetesek', 'POST', { tanar_id: masikTanarId }, cookies[2]);
        assert.equal(r.status, 404);
        r = await req('/api/auth/naptar/foglalas', 'POST', { id: masikIdopont }, cookies[2]);
        assert.equal(r.status, 200);
        r = await req('/api/auth/beszelgetesek', 'POST', { tanar_id: masikTanarId }, cookies[2]);
        assert.equal(r.status, 200);
        r = await req('/api/auth/naptar/lemondas', 'POST', { id: elsoIdopont, indok: '   ' }, cookies[2]);
        assert.equal(r.status, 400);
        r = await req('/api/auth/naptar/lemondas', 'POST', { id: elsoIdopont, indok: 'Indok' }, cookies[1]);
        assert.equal(r.status, 404);
        r = await req(
            '/api/auth/naptar/lemondas',
            'POST',
            { id: elsoIdopont, indok: 'Betegség' },
            cookies[2],
        );
        assert.equal(r.status, 200);
        r = await req('/api/auth/naptar?tol=2099-08-14&ig=2099-08-14', 'GET', null, cookies[0]);
        assert.equal(r.body.data.idopontok.find((x) => x.id === elsoIdopont).diak_id, null);
        r = await req('/api/auth/ertesitesek', 'GET', null, cookies[0]);
        assert.equal(r.status, 200);
        assert.equal(r.body.data.length, 1);
        assert.equal(r.body.data[0].indok, 'Betegség');
        const tanariErtesites = r.body.data[0].id;
        r = await req(`/api/auth/ertesitesek/${tanariErtesites}/olvasva`, 'POST', {}, cookies[2]);
        assert.equal(r.status, 404);
        r = await req(`/api/auth/ertesitesek/${tanariErtesites}/olvasva`, 'POST', {}, cookies[0]);
        assert.equal(r.status, 200);
        r = await req('/api/auth/ertesitesek', 'GET', null, cookies[0]);
        assert.equal(r.body.data.length, 0);
        r = await req(
            '/api/auth/naptar/lemondas',
            'POST',
            { id: masikIdopont, indok: 'Közbejött valami' },
            cookies[1],
        );
        assert.equal(r.status, 200);
        r = await req('/api/auth/naptar?tol=2099-08-15&ig=2099-08-15', 'GET', null, cookies[1]);
        assert.equal(r.body.data.idopontok.length, 0);
        r = await req('/api/auth/ertesitesek', 'GET', null, cookies[2]);
        assert.equal(r.status, 200);
        assert.equal(r.body.data.length, 1);
        assert.equal(r.body.data[0].indok, 'Közbejött valami');
        r = await req(
            '/api/auth/naptar/lemondas',
            'POST',
            { id: masikIdopont, indok: 'Ismétlés' },
            cookies[1],
        );
        assert.equal(r.status, 404);
        r = await req('/api/auth/tanari-profil', 'PUT', { ...p, publikus: false }, cookies[0]);
        assert.equal(r.status, 200);
        assert.equal((await req('/api/media/' + pic2)).status, 404);
        assert.equal((await req('/api/media/' + vid)).status, 404);
        for (const id of [pic2, vid, ...docs])
            assert.equal((await req('/api/auth/media/' + id, 'DELETE', null, cookies[0])).status, 204);
    } finally {
        await stop();
        try {
            const [ts] = await db.execute('SELECT id FROM tanar WHERE email IN (?,?)', emails.slice(0, 2));
            for (const t of ts) await db.execute('DELETE FROM idopont WHERE tanar_id=?', [t.id]);
            await db.execute('DELETE FROM fiok WHERE email IN (?,?,?)', emails);
            await db.execute('DELETE FROM tanar WHERE email IN (?,?)', emails.slice(0, 2));
            await db.execute('DELETE FROM diak WHERE email=?', [emails[2]]);
        } finally {
            await db.end();
            if (dir) await fs.rm(dir, { recursive: true, force: true });
        }
    }
});
