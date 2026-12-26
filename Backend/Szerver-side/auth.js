const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { Router } = require('express');
const db = require('./db');
const { beolvasDokumentumokat, regisztracioFeltoltes } = require('./modules/jelentkezes-dokumentumok');

const auth = Router();
const scryptAsync = promisify(scrypt);
const munkamenetIdotartam = 24 * 60 * 60 * 1000;
const cookieNev = 'maganora_session';
const cookieBeallitasok = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
};

function normalizaltEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function ervenyesEmail(email) {
    return email.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function jelszoLenyomat(jelszo, so) {
    return scryptAsync(jelszo, so, 64, { N: 32768, maxmem: 64 * 1024 * 1024 });
}

function tokenLenyomat(token) {
    return createHash('sha256').update(token).digest();
}

function munkamenetToken(req) {
    return req.headers.cookie?.match(/(?:^|;\s*)maganora_session=([a-f0-9]{64})(?:;|$)/)?.[1];
}

auth.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

const regisztracioKezelese = async (req, res) => {
    const { nev, jelszo, szerepkor, tantargy, tanulasi_cel, tapasztalat_leiras } = req.body || {};
    const teljesNev = typeof nev === 'string' ? nev.trim() : '';
    const email = normalizaltEmail(req.body?.email);

    if (
        !teljesNev ||
        teljesNev.length > 100 ||
        !ervenyesEmail(email) ||
        typeof jelszo !== 'string' ||
        jelszo.length < 8 ||
        jelszo.length > 128
    ) {
        return res
            .status(400)
            .json({ error: 'Adj meg nevet, érvényes e-mail-címet és 8–128 karakteres jelszót.' });
    }
    const tantargyak = [
        'matematika',
        'fizika',
        'kemia',
        'informatika',
        'magyar',
        'tortenelem',
        'angol',
        'nemet',
        'egyeb',
    ];
    const celok = ['felzarkoztatas', 'felveteli', 'erettsegi', 'emelt_erettsegi', 'egyetem', 'egyeb'];
    const listava = (ertek) => {
        if (Array.isArray(ertek)) return ertek;
        if (typeof ertek === 'string') return [ertek];
        return [];
    };
    const tantargyLista = listava(tantargy);
    const celLista = listava(tanulasi_cel);
    const ervenyesLista = (lista, megengedett) =>
        lista.length > 0 &&
        lista.length <= megengedett.length &&
        new Set(lista).size === lista.length &&
        lista.every((ertek) => megengedett.includes(ertek));
    if (
        !['diak', 'tanar'].includes(szerepkor) ||
        !ervenyesLista(tantargyLista, tantargyak) ||
        (szerepkor === 'diak' && !ervenyesLista(celLista, celok)) ||
        (szerepkor === 'tanar' &&
            (typeof tapasztalat_leiras !== 'string' ||
                !tapasztalat_leiras.trim() ||
                tapasztalat_leiras.trim().length > 1000))
    ) {
        return res.status(400).json({ error: 'Válaszd ki a szerepkört és a hozzá tartozó adatokat.' });
    }

    const dokumentumok = beolvasDokumentumokat(req.files);
    if (szerepkor === 'tanar') {
        if (dokumentumok.some((d) => !d.mime))
            return res
                .status(400)
                .json({ error: 'Mindkét dokumentum kötelező, PDF, PNG vagy JPEG formátumban.' });
    }

    const so = randomBytes(16);
    const lenyomat = await jelszoLenyomat(jelszo, so);
    const kapcsolat = await db.getConnection();
    try {
        await kapcsolat.beginTransaction();
        const [eredmeny] = await kapcsolat.execute(
            `INSERT INTO fiok (nev, email, jelszo_so, jelszo_lenyomat)
            VALUES (?, ?, ?, ?)`,
            [teljesNev, email, so, lenyomat],
        );
        if (szerepkor === 'diak') {
            await kapcsolat.execute(
                `INSERT INTO regisztracios_adatok (fiok_id, szerepkor, tantargy, tanulasi_cel, vegzettseg)
            VALUES (?, ?, ?, ?, NULL)`,
                [eredmeny.insertId, szerepkor, tantargyLista[0], celLista[0]],
            );
            for (const [tipus, ertek] of [
                ...tantargyLista.map((v) => ['tantargy', v]),
                ...celLista.map((v) => ['tanulasi_cel', v]),
            ]) {
                await kapcsolat.execute(
                    `INSERT INTO regisztracios_valasztas (fiok_id, tipus, ertek)
            VALUES (?, ?, ?)`,
                    [eredmeny.insertId, tipus, ertek],
                );
            }
            const [diak] = await kapcsolat.execute('INSERT INTO diak (nev, email) VALUES (?, ?)', [
                teljesNev,
                email,
            ]);
            await kapcsolat.execute('INSERT INTO fiok_diak (fiok_id, diak_id) VALUES (?, ?)', [
                eredmeny.insertId,
                diak.insertId,
            ]);
        } else {
            await kapcsolat.execute(
                `INSERT INTO tanari_jelentkezes (fiok_id, tantargyak, tapasztalat_leiras)
            VALUES (?, ?, ?)`,
                [eredmeny.insertId, JSON.stringify(tantargyLista), tapasztalat_leiras.trim()],
            );
            for (const dokumentum of dokumentumok)
                await kapcsolat.execute(
                    `INSERT INTO jelentkezes_dokumentum (fiok_id, tipus, mime, adat)
            VALUES (?, ?, ?, ?)`,
                    [eredmeny.insertId, dokumentum.tipus, dokumentum.mime, dokumentum.adat],
                );
        }
        await kapcsolat.commit();
        return res.status(201).json({ data: { id: eredmeny.insertId, nev: teljesNev, email } });
    } catch (hiba) {
        await kapcsolat.rollback();
        if (hiba.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Ehhez az e-mail-címhez már tartozik fiók.' });
        }
        throw hiba;
    } finally {
        kapcsolat.release();
    }
};

// Létrehozza a diákfiókot vagy fogadja a tanári jelentkezést.
auth.post('/regisztracio', regisztracioFeltoltes, regisztracioKezelese);

const bejelentkezesKezelese = async (req, res) => {
    const email = normalizaltEmail(req.body?.email);
    const jelszo = req.body?.jelszo;
    if (!ervenyesEmail(email) || typeof jelszo !== 'string' || jelszo.length < 8 || jelszo.length > 128) {
        return res.status(401).json({ error: 'Hibás e-mail-cím vagy jelszó.' });
    }

    const [[fiok]] = await db.execute(
        `SELECT f.id, f.nev, f.email, f.jelszo_so, f.jelszo_lenyomat,
            ra.szerepkor, tj.allapot AS jelentkezes_allapot,
            EXISTS(SELECT 1 FROM admin_jogosultsag aj WHERE aj.fiok_id=f.id) AS admin
     FROM fiok f
     LEFT JOIN regisztracios_adatok ra ON ra.fiok_id=f.id
     LEFT JOIN tanari_jelentkezes tj ON tj.fiok_id=f.id
     WHERE f.email = ?`,
        [email],
    );
    const lenyomat = await jelszoLenyomat(jelszo, fiok?.jelszo_so ?? Buffer.alloc(16));
    if (!fiok || !timingSafeEqual(lenyomat, fiok.jelszo_lenyomat)) {
        return res.status(401).json({ error: 'Hibás e-mail-cím vagy jelszó.' });
    }

    const elozoToken = munkamenetToken(req);
    await db.execute('DELETE FROM munkamenet WHERE lejarat <= UTC_TIMESTAMP()');
    const token = randomBytes(32).toString('hex');
    await db.execute(
        `INSERT INTO munkamenet (token_lenyomat, fiok_id, lejarat)
            VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 24 HOUR)`,
        [tokenLenyomat(token), fiok.id],
    );
    if (elozoToken) {
        await db.execute('DELETE FROM munkamenet WHERE token_lenyomat = ?', [tokenLenyomat(elozoToken)]);
    }
    res.cookie(cookieNev, token, { ...cookieBeallitasok, maxAge: munkamenetIdotartam });
    res.json({
        data: {
            id: fiok.id,
            nev: fiok.nev,
            email: fiok.email,
            szerepkor: fiok.szerepkor,
            jelentkezes_allapot: fiok.jelentkezes_allapot,
            admin: Boolean(fiok.admin),
        },
    });
};
// Ellenőrzi a belépési adatokat és létrehozza a munkamenetet.
auth.post('/bejelentkezes', bejelentkezesKezelese);

async function bejelentkezestIgenyel(req, res, next) {
    try {
        const token = munkamenetToken(req);

        if (token) {
            const [[fiok]] = await db.execute(
                `SELECT fiok.id, fiok.nev, fiok.email, ra.szerepkor,
                    tj.allapot AS jelentkezes_allapot,
                    EXISTS(SELECT 1 FROM korabbi_tanar_jogosultsag kt WHERE kt.fiok_id=fiok.id) AS korabbi_tanar,
                    EXISTS(SELECT 1 FROM admin_jogosultsag aj WHERE aj.fiok_id=fiok.id) AS admin
                FROM munkamenet
                JOIN fiok ON fiok.id = munkamenet.fiok_id
                LEFT JOIN regisztracios_adatok ra ON ra.fiok_id = fiok.id
                LEFT JOIN tanari_jelentkezes tj ON tj.fiok_id = fiok.id
                WHERE token_lenyomat = ? AND lejarat > UTC_TIMESTAMP()`,
                [tokenLenyomat(token)],
            );

            if (fiok) {
                fiok.admin = Boolean(fiok.admin);
                req.fiok = fiok;
                return next();
            }
        }

        return res.status(401).json({ error: 'A művelethez jelentkezz be.' });
    } catch (hiba) {
        return next(hiba);
    }
}

require('./modules/admin-jelentkezesek')(auth, bejelentkezestIgenyel);

require('./modules/tanari-profil').sajatVegpontok(auth, bejelentkezestIgenyel);
require('./modules/tanari-media').sajat(auth, bejelentkezestIgenyel);
require('./modules/chat')(auth, bejelentkezestIgenyel);
require('./modules/lemondas')(auth, bejelentkezestIgenyel);

// Visszaadja a bejelentkezett felhasználó adatait.
auth.get('/profil', bejelentkezestIgenyel, (req, res) => {
    res.json({ data: req.fiok });
});

require('./modules/naptar')(auth, bejelentkezestIgenyel);

const kijelentkezesKezelese = async (req, res) => {
    const token = munkamenetToken(req);
    if (token) {
        await db.execute('DELETE FROM munkamenet WHERE token_lenyomat = ?', [tokenLenyomat(token)]);
    }
    res.clearCookie(cookieNev, cookieBeallitasok).status(204).end();
};
// Megszünteti az aktuális bejelentkezést.
auth.post('/kijelentkezes', kijelentkezesKezelese);

module.exports = auth;
