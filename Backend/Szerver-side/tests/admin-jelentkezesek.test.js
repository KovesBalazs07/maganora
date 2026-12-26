const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');
if (
    !/^mentora_test_[a-f0-9]+$/.test(process.env.DB_NAME || '') ||
    !['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST || '')
)
    throw Error('Csak elkülönített helyi tesztadatbázison futtatható.');
const root = path.join(__dirname, '..'),
    base = 'http://127.0.0.1:31896',
    env = { ...process.env, PORT: '31896' };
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
test('Adminisztrátori elbírálás és jogosultsági határok', { timeout: 60000 }, async () => {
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
        const password = 'FictionalTestPassword123';
        const hibasJelentkezes = new FormData();
        for (const [kulcs, ertek] of Object.entries({
            nev: 'Teszt Tanár',
            email: 'hibas-dokumentum@example.invalid',
            jelszo: password,
            szerepkor: 'tanar',
            tantargy: '["angol"]',
            tapasztalat_leiras: 'Teszttapasztalat',
        }))
            hibasJelentkezes.append(kulcs, ertek);
        hibasJelentkezes.append(
            'igazolvany',
            new Blob([Buffer.from('89504e470d0a1a0a', 'hex')]),
            'igazolvany.png',
        );
        assert.equal(
            (await fetch(base + '/api/auth/regisztracio', { method: 'POST', body: hibasJelentkezes })).status,
            400,
        );
        hibasJelentkezes.append('vegzettseg', new Blob(['nem kép']), 'vegzettseg.png');
        assert.equal(
            (await fetch(base + '/api/auth/regisztracio', { method: 'POST', body: hibasJelentkezes })).status,
            400,
        );
        async function register(name, role) {
            const r = await req('/api/auth/regisztracio', 'POST', {
                nev: name,
                email: `${name}@example.invalid`,
                jelszo: password,
                szerepkor: role,
                tantargy: ['angol'],
                ...(role === 'tanar'
                    ? { tapasztalat_leiras: 'Teszttapasztalat.' }
                    : { tanulasi_cel: ['erettsegi'] }),
            });
            assert.equal(r.status, 201);
            return r.body.data.id;
        }
        async function login(name) {
            const r = await req('/api/auth/bejelentkezes', 'POST', {
                email: `${name}@example.invalid`,
                jelszo: password,
            });
            assert.equal(r.status, 200);
            return r;
        }
        const adminId = await register('reviewer', 'diak'),
            studentId = await register('student2', 'diak'),
            pending = await register('applicant1', 'tanar'),
            rejected = await register('applicant2', 'tanar'),
            teacherId = await register('ordinaryteacher', 'tanar');
        const run = (file, ...args) =>
            spawnSync(process.execPath, [file, ...args.map(String)], {
                cwd: root,
                env: { ...env, MENTORA_LOCAL_REVIEW: '1' },
                encoding: 'utf8',
            });
        assert.equal(run('jelentkezes-operator.js', 'approve', teacherId).status, 0);
        assert.equal(run('admin-operator.js', 'grant', adminId).status, 0);
        const admin = await login('reviewer'),
            student = await login('student2'),
            applicant = await login('applicant1'),
            teacher = await login('ordinaryteacher');
        assert.equal(admin.body.data.admin, true);
        assert.equal(applicant.body.data.jelentkezes_allapot, 'pending');
        assert.equal(
            (await req('/api/auth/profil', 'GET', null, applicant.cookie)).body.data.jelentkezes_allapot,
            'pending',
        );
        assert.equal((await req('/api/auth/tanari-profil', 'PUT', {}, applicant.cookie)).status, 403);
        assert.equal((await req('/api/auth/naptar/idopont', 'POST', {}, applicant.cookie)).status, 403);
        for (const cookie of [null, student.cookie, applicant.cookie, teacher.cookie])
            for (const [url, method, body] of [
                ['/api/auth/admin/jelentkezesek', 'GET'],
                [`/api/auth/admin/jelentkezesek/${pending}`, 'GET'],
                [
                    `/api/auth/admin/jelentkezesek/${pending}/dontes`,
                    'POST',
                    { muvelet: 'approve', admin: true, reviewer: adminId },
                ],
            ])
                assert.equal((await req(url, method, body, cookie)).status, cookie ? 403 : 401);
        let r = await req('/api/auth/admin/jelentkezesek', 'GET', null, admin.cookie);
        assert.equal(r.status, 200);
        assert.equal(r.body.data.length, 2);
        assert.equal(
            (await req(`/api/auth/admin/jelentkezesek/${pending}`, 'GET', null, admin.cookie)).status,
            200,
        );
        for (const tipus of ['igazolvany', 'vegzettseg']) {
            const url = `${base}/api/auth/admin/jelentkezesek/${pending}/dokumentum/${tipus}`;
            const tiltott = await fetch(url, { headers: { Cookie: student.cookie } });
            assert.equal(tiltott.status, 403);
            const dokumentum = await fetch(url, { headers: { Cookie: admin.cookie } });
            assert.equal(dokumentum.status, 200);
            assert.equal(dokumentum.headers.get('content-type'), 'image/png');
            assert.deepEqual(
                Buffer.from(await dokumentum.arrayBuffer()),
                Buffer.from('89504e470d0a1a0a', 'hex'),
            );
        }
        assert.equal(
            (await req('/api/auth/jelentkezes/dokumentumok', 'POST', {}, applicant.cookie)).status,
            404,
        );
        assert.equal(
            (
                await req(
                    `/api/auth/admin/jelentkezesek/${pending}/dontes`,
                    'POST',
                    { muvelet: 'approve', reviewer: studentId },
                    admin.cookie,
                )
            ).status,
            200,
        );
        assert.equal(
            (
                await req(
                    `/api/auth/admin/jelentkezesek/${pending}/dontes`,
                    'POST',
                    { muvelet: 'approve' },
                    admin.cookie,
                )
            ).status,
            409,
        );
        assert.equal(
            (
                await req(
                    `/api/auth/admin/jelentkezesek/${rejected}/dontes`,
                    'POST',
                    { muvelet: 'reject' },
                    admin.cookie,
                )
            ).status,
            200,
        );
        const approved = await login('applicant1'),
            declined = await login('applicant2');
        assert.equal(approved.body.data.szerepkor, 'tanar');
        assert.equal(declined.body.data.szerepkor, null);
        assert.equal(declined.body.data.jelentkezes_allapot, 'rejected');
        assert.equal((await req('/api/auth/tanari-profil', 'PUT', {}, declined.cookie)).status, 403);
        assert.equal((await req('/api/auth/naptar/idopont', 'POST', {}, declined.cookie)).status, 403);
        assert.equal((await req('/api/tanarok')).body.data.length, 0);
        const profile = {
            megjelenitett_nev: 'Fiktív Tanár',
            rovid_bemutatkozas: 'Bemutatkozás.',
            bemutatkozas: '',
            tantargyak: ['angol'],
            tapasztalat: 2,
            oradij: 5000,
            forma: 'online',
            varos: '',
            celcsoportok: ['felnott'],
            modszerek: '',
            celok: ['vizsga'],
            publikus: true,
        };
        assert.equal((await req('/api/auth/tanari-profil', 'PUT', profile, approved.cookie)).status, 200);
        assert.equal((await req('/api/tanarok')).body.data.length, 1);
        const db = require('../db');
        const [rows] = await db.execute(
            'SELECT fiok_id,elbiralta,elbiralva FROM tanari_jelentkezes WHERE fiok_id IN (?,?)',
            [pending, rejected],
        );
        assert.ok(rows.every((x) => x.elbiralta === `fiok:${adminId}` && x.elbiralva));
        await db.end();
    } finally {
        server.kill();
    }
});
