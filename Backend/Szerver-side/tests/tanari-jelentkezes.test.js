const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');
if (
    !/^mentora_test_[a-f0-9]+$/.test(process.env.DB_NAME || '') ||
    !['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST || '')
)
    throw new Error('Csak elkülönített helyi tesztadatbázison futtatható.');
const root = path.join(__dirname, '..'),
    base = 'http://127.0.0.1:31894';
const env = { ...process.env, PORT: '31894' };
async function req(url, method = 'GET', body, cookie) {
    let payload = body ? JSON.stringify(body) : undefined;
    const headers = {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
    };
    if (url === '/api/auth/regisztracio' && body?.szerepkor === 'tanar') {
        payload = new FormData();
        for (const [key, value] of Object.entries(body))
            payload.append(key, Array.isArray(value) ? JSON.stringify(value) : value);
        const file = new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' });
        payload.append('igazolvany', file, 'igazolvany.png');
        payload.append('vegzettseg', file, 'vegzettseg.png');
        delete headers['Content-Type'];
    }
    const r = await fetch(base + url, { method, headers, ...(payload ? { body: payload } : {}) });
    return { status: r.status, body: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] };
}
function review(action, id, extra = {}) {
    return spawnSync(process.execPath, ['jelentkezes-operator.js', action, ...(id ? [String(id)] : [])], {
        cwd: root,
        env: { ...env, MENTORA_LOCAL_REVIEW: '1', ...extra },
        encoding: 'utf8',
    });
}
test('Jelentkezés, magán állapot, jogosultság és helyi elbírálás', { timeout: 60000 }, async () => {
    const server = spawn(process.execPath, ['index.js'], { cwd: root, env, stdio: 'ignore' });
    try {
        let ready = false;
        for (let n = 0; n < 100; n++) {
            try {
                if ((await fetch(base + '/api/health')).ok) {
                    ready = true;
                    break;
                }
            } catch {}
            await new Promise((r) => setTimeout(r, 100));
        }
        assert.ok(ready);
        const common = {
            jelszo: 'BiztonsagosTeszt123',
            tantargy: ['angol'],
            nev: 'Kitalált Tanár',
            szerepkor: 'tanar',
        };
        let r = await req('/api/auth/regisztracio', 'POST', {
            ...common,
            email: 'invalid@example.invalid',
            tapasztalat_leiras: '  ',
        });
        assert.equal(r.status, 400);
        r = await req('/api/auth/regisztracio', 'POST', {
            ...common,
            email: 'approved@example.invalid',
            tapasztalat_leiras: 'Több év korrepetálás.',
        });
        assert.equal(r.status, 201);
        const accepted = r.body.data.id;
        r = await req('/api/auth/regisztracio', 'POST', {
            ...common,
            email: 'rejected@example.invalid',
            tapasztalat_leiras: 'Egy év korrepetálás.',
        });
        assert.equal(r.status, 201);
        const rejected = r.body.data.id;
        r = await req('/api/auth/regisztracio', 'POST', {
            nev: 'Kitalált Diák',
            email: 'student@example.invalid',
            jelszo: common.jelszo,
            szerepkor: 'diak',
            tantargy: ['angol'],
            tanulasi_cel: ['erettsegi'],
        });
        assert.equal(r.status, 201);
        r = await req('/api/auth/bejelentkezes', 'POST', {
            email: 'student@example.invalid',
            jelszo: common.jelszo,
        });
        assert.equal(r.status, 200);
        assert.equal(r.body.data.szerepkor, 'diak');
        r = await req('/api/auth/bejelentkezes', 'POST', {
            email: 'approved@example.invalid',
            jelszo: common.jelszo,
        });
        assert.equal(r.status, 200);
        const cookie = r.cookie;
        assert.equal(r.body.data.szerepkor, null);
        assert.equal(r.body.data.jelentkezes_allapot, 'pending');
        r = await req('/api/auth/profil', 'GET', null, cookie);
        assert.equal(r.body.data.jelentkezes_allapot, 'pending');
        r = await req('/api/auth/naptar', 'GET', null, cookie);
        assert.equal(r.status, 403);
        assert.equal(
            r.body.error,
            'A tanári jelentkezésed elbírálás alatt áll. A naptárt a jóváhagyás után használhatod.',
        );
        assert.equal((await req('/api/auth/tanari-profil', 'PUT', {}, cookie)).status, 403);
        assert.equal(
            (
                await req(
                    '/api/auth/naptar/idopont',
                    'POST',
                    { datum: '2099-01-01', kezdete: '10:00', vege: '11:00', tipus: 'online' },
                    cookie,
                )
            ).status,
            403,
        );
        assert.equal((await req('/api/auth/media', 'GET', null, cookie)).status, 403);
        assert.equal((await req('/api/auth/admin/jelentkezesek', 'GET', null, cookie)).status, 403);
        assert.equal((await req('/api/tanarok')).body.data.length, 0);
        assert.notEqual(review('approve', accepted, { MENTORA_LOCAL_REVIEW: '0' }).status, 0);
        assert.notEqual(review('approve', accepted, { DB_HOST: 'example.invalid' }).status, 0);
        assert.equal(review('list').status, 0);
        assert.equal(review('approve', accepted).status, 0);
        assert.equal(review('reject', rejected).status, 0);
        assert.notEqual(review('approve', rejected).status, 0);
        r = await req('/api/auth/profil', 'GET', null, cookie);
        assert.equal(r.body.data.szerepkor, 'tanar');
        assert.equal(r.body.data.jelentkezes_allapot, 'approved');
        r = await req('/api/auth/tanari-profil', 'GET', null, cookie);
        assert.equal(r.status, 200);
        assert.equal(r.body.data, null);
        assert.equal((await req('/api/tanarok')).body.data.length, 0);
        r = await req(
            '/api/auth/naptar/idopont',
            'POST',
            { datum: '2099-01-01', kezdete: '10:00', vege: '11:00', tipus: 'online' },
            cookie,
        );
        assert.equal(r.status, 201);
        r = await req('/api/auth/bejelentkezes', 'POST', {
            email: 'rejected@example.invalid',
            jelszo: common.jelszo,
        });
        assert.equal(r.body.data.jelentkezes_allapot, 'rejected');
        assert.equal(r.body.data.szerepkor, null);
        assert.equal((await req('/api/auth/tanari-profil', 'PUT', {}, r.cookie)).status, 403);
        assert.equal(
            (
                await req(
                    '/api/auth/naptar/idopont',
                    'POST',
                    { datum: '2099-01-01', kezdete: '10:00', vege: '11:00', tipus: 'online' },
                    r.cookie,
                )
            ).status,
            403,
        );
        const db = require('../db');
        const [rows] = await db.execute(
            'SELECT fiok_id,allapot,elbiralta,elbiralva FROM tanari_jelentkezes ORDER BY fiok_id',
        );
        assert.equal(rows.length, 2);
        assert.ok(rows.every((x) => x.elbiralta && x.elbiralva));
        await db.end();
    } finally {
        server.kill();
    }
});
