const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { Router } = require('express');
const multer = require('multer');
const db = require('./db');

const auth = Router();
const scryptAsync = promisify(scrypt);
const munkamenetIdotartam = 24 * 60 * 60 * 1000;
const cookieNev = 'maganora_session';
const cookieBeallitasok = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth'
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

const dokumentumFeltoltes = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 2, fields: 12 } }).fields([{ name: 'igazolvany', maxCount: 1 }, { name: 'vegzettseg', maxCount: 1 }]);
function beolvasDokumentumokat(files) {
    return ['igazolvany', 'vegzettseg'].map(tipus => {
        const adat = files?.[tipus]?.[0]?.buffer;
        const mime = adat?.subarray(0, 5).toString() === '%PDF-' ? 'application/pdf'
            : adat?.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png'
            : adat?.[0] === 255 && adat?.[1] === 216 && adat?.[2] === 255 ? 'image/jpeg' : null;
        return { tipus, mime, adat };
    });
}
auth.post('/regisztracio', (req, res, next) => {
    if (!req.is('multipart/form-data')) return next();
    dokumentumFeltoltes(req, res, err => {
        if (err) return res.status(400).json({ error: 'A fájl feltöltése sikertelen. Fájlonként legfeljebb 5 MB engedélyezett.' });
        try { req.body.tantargy = JSON.parse(req.body.tantargy); } catch { return res.status(400).json({ error: 'Hibás tantárgyak.' }); }
        next();
    });
}, async (req, res) => {
    const { nev, jelszo, szerepkor, tantargy, tanulasi_cel, tapasztalat_leiras } = req.body || {};
    const teljesNev = typeof nev === 'string' ? nev.trim() : '';
    const email = normalizaltEmail(req.body?.email);

    if (!teljesNev || teljesNev.length > 100 || !ervenyesEmail(email) ||
        typeof jelszo !== 'string' || jelszo.length < 8 || jelszo.length > 128) {
        return res.status(400).json({ error: 'Adj meg nevet, érvényes e-mail-címet és 8–128 karakteres jelszót.' });
    }
    const tantargyak = ['matematika', 'fizika', 'kemia', 'informatika', 'magyar', 'tortenelem', 'angol', 'nemet', 'egyeb'];
    const celok = ['felzarkoztatas', 'felveteli', 'erettsegi', 'emelt_erettsegi', 'egyetem', 'egyeb'];
    const listava = ertek => Array.isArray(ertek) ? ertek : typeof ertek === 'string' ? [ertek] : [];
    const tantargyLista = listava(tantargy);
    const celLista = listava(tanulasi_cel);
    const ervenyesLista = (lista, megengedett) =>
        lista.length > 0 && lista.length <= megengedett.length &&
        new Set(lista).size === lista.length && lista.every(ertek => megengedett.includes(ertek));
    if (!['diak', 'tanar'].includes(szerepkor) || !ervenyesLista(tantargyLista, tantargyak) ||
        (szerepkor === 'diak' && !ervenyesLista(celLista, celok)) ||
        (szerepkor === 'tanar' && (typeof tapasztalat_leiras !== 'string' || !tapasztalat_leiras.trim() || tapasztalat_leiras.trim().length > 1000))) {
        return res.status(400).json({ error: 'Válaszd ki a szerepkört és a hozzá tartozó adatokat.' });
    }

    const dokumentumok = beolvasDokumentumokat(req.files);
    if (szerepkor === 'tanar') {
        if (dokumentumok.some(d => !d.mime)) return res.status(400).json({ error: 'Mindkét dokumentum kötelező, PDF, PNG vagy JPEG formátumban.' });
    }

    const so = randomBytes(16);
    const lenyomat = await jelszoLenyomat(jelszo, so);
    const kapcsolat = await db.getConnection();
    try {
        await kapcsolat.beginTransaction();
        const [eredmeny] = await kapcsolat.execute(
            'INSERT INTO fiok (nev, email, jelszo_so, jelszo_lenyomat) VALUES (?, ?, ?, ?)',
            [teljesNev, email, so, lenyomat]
        );
        if (szerepkor === 'diak') {
            await kapcsolat.execute(
                'INSERT INTO regisztracios_adatok (fiok_id, szerepkor, tantargy, tanulasi_cel, vegzettseg) VALUES (?, ?, ?, ?, NULL)',
                [eredmeny.insertId, szerepkor, tantargyLista[0], celLista[0]]
            );
            for (const [tipus, ertek] of [...tantargyLista.map(v => ['tantargy', v]), ...celLista.map(v => ['tanulasi_cel', v])]) {
                await kapcsolat.execute('INSERT INTO regisztracios_valasztas (fiok_id, tipus, ertek) VALUES (?, ?, ?)', [eredmeny.insertId, tipus, ertek]);
            }
            const [diak] = await kapcsolat.execute(
                'INSERT INTO diak (nev, email) VALUES (?, ?)',
                [teljesNev, email]
            );
            await kapcsolat.execute(
                'INSERT INTO fiok_diak (fiok_id, diak_id) VALUES (?, ?)',
                [eredmeny.insertId, diak.insertId]
            );
        } else {
            await kapcsolat.execute('INSERT INTO tanari_jelentkezes (fiok_id, tantargyak, tapasztalat_leiras) VALUES (?, ?, ?)', [eredmeny.insertId, JSON.stringify(tantargyLista), tapasztalat_leiras.trim()]);
            for (const dokumentum of dokumentumok) await kapcsolat.execute('INSERT INTO jelentkezes_dokumentum (fiok_id, tipus, mime, adat) VALUES (?, ?, ?, ?)', [eredmeny.insertId, dokumentum.tipus, dokumentum.mime, dokumentum.adat]);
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
});

auth.post('/bejelentkezes', async (req, res) => {
    const email = normalizaltEmail(req.body?.email);
    const jelszo = req.body?.jelszo;
    if (!ervenyesEmail(email) || typeof jelszo !== 'string' ||
        jelszo.length < 8 || jelszo.length > 128) {
        return res.status(401).json({ error: 'Hibás e-mail-cím vagy jelszó.' });
    }

    const [[fiok]] = await db.execute(
        'SELECT f.id, f.nev, f.email, f.jelszo_so, f.jelszo_lenyomat, ra.szerepkor, tj.allapot AS jelentkezes_allapot, EXISTS(SELECT 1 FROM admin_jogosultsag aj WHERE aj.fiok_id=f.id) AS admin FROM fiok f LEFT JOIN regisztracios_adatok ra ON ra.fiok_id=f.id LEFT JOIN tanari_jelentkezes tj ON tj.fiok_id=f.id WHERE f.email = ?', [email]
    );
    const lenyomat = await jelszoLenyomat(jelszo, fiok?.jelszo_so ?? Buffer.alloc(16));
    if (!fiok || !timingSafeEqual(lenyomat, fiok.jelszo_lenyomat)) {
        return res.status(401).json({ error: 'Hibás e-mail-cím vagy jelszó.' });
    }

    const elozoToken = munkamenetToken(req);
    await db.execute('DELETE FROM munkamenet WHERE lejarat <= UTC_TIMESTAMP()');
    const token = randomBytes(32).toString('hex');
    await db.execute(
        'INSERT INTO munkamenet (token_lenyomat, fiok_id, lejarat) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 24 HOUR)',
        [tokenLenyomat(token), fiok.id]
    );
    if (elozoToken) {
        await db.execute('DELETE FROM munkamenet WHERE token_lenyomat = ?', [tokenLenyomat(elozoToken)]);
    }
    res.cookie(cookieNev, token, { ...cookieBeallitasok, maxAge: munkamenetIdotartam });
    res.json({ data: { id: fiok.id, nev: fiok.nev, email: fiok.email, szerepkor: fiok.szerepkor, jelentkezes_allapot: fiok.jelentkezes_allapot, admin: Boolean(fiok.admin) } });
});

async function bejelentkezestIgenyel(req, res, next) {
    const token = munkamenetToken(req);
    if (token) {
        const [[fiok]] = await db.execute(
            `SELECT fiok.id, fiok.nev, fiok.email, ra.szerepkor, tj.allapot AS jelentkezes_allapot, EXISTS(SELECT 1 FROM korabbi_tanar_jogosultsag kt WHERE kt.fiok_id=fiok.id) AS korabbi_tanar, EXISTS(SELECT 1 FROM admin_jogosultsag aj WHERE aj.fiok_id=fiok.id) AS admin
             FROM munkamenet JOIN fiok ON fiok.id = munkamenet.fiok_id
             LEFT JOIN regisztracios_adatok ra ON ra.fiok_id = fiok.id
             LEFT JOIN tanari_jelentkezes tj ON tj.fiok_id = fiok.id
             WHERE token_lenyomat = ? AND lejarat > UTC_TIMESTAMP()`,
            [tokenLenyomat(token)]
        );
        if (fiok) {
            fiok.admin = Boolean(fiok.admin);
            req.fiok = fiok;
            return next();
        }
    }
    res.status(401).json({ error: 'A művelethez jelentkezz be.' });
}

require('./admin-jelentkezesek')(auth, bejelentkezestIgenyel);
auth.post('/jelentkezes/dokumentumok', bejelentkezestIgenyel, (req, res, next) => {
    dokumentumFeltoltes(req, res, err => err ? res.status(400).json({error: 'A fájlok legfeljebb 5 MB méretűek lehetnek.'}) : next());
}, async (req, res) => {
    const dokumentumok = beolvasDokumentumokat(req.files);
    if (dokumentumok.some(d => !d.mime)) return res.status(400).json({error: 'Mindkét dokumentum kötelező, PDF, PNG vagy JPEG formátumban.'});
    const c = await db.getConnection();
    try {
        await c.beginTransaction();
        const [[j]] = await c.execute('SELECT allapot FROM tanari_jelentkezes WHERE fiok_id=? FOR UPDATE', [req.fiok.id]);
        if (!j || j.allapot !== 'pending') { await c.rollback(); return res.status(403).json({error: 'Csak függő jelentkezéshez tölthetők fel dokumentumok.'}); }
        for (const d of dokumentumok) await c.execute('INSERT INTO jelentkezes_dokumentum (fiok_id, tipus, mime, adat) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE mime=VALUES(mime), adat=VALUES(adat)', [req.fiok.id, d.tipus, d.mime, d.adat]);
        await c.commit(); res.json({data:{sikeres:true}});
    } catch (e) { await c.rollback(); throw e; } finally { c.release(); }
});
require('./tanari-profil').sajatVegpontok(auth, bejelentkezestIgenyel);
require('./tanari-media').sajat(auth, bejelentkezestIgenyel);
require('./chat')(auth, bejelentkezestIgenyel);
require('./lemondas')(auth, bejelentkezestIgenyel);

auth.get('/profil', bejelentkezestIgenyel, (req, res) => {
    res.json({ data: req.fiok });
});

function datumHelyes(datum) {
    if (typeof datum !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(datum) || datum < '1000-01-01') return false;
    const parsed = new Date(datum + 'T00:00:00Z');
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === datum;
}

function idoszak(req, res, next) {
    const { tol, ig } = req.query;
    if ((tol !== undefined && !datumHelyes(tol)) ||
        (ig !== undefined && !datumHelyes(ig)) || (tol && ig && tol > ig)) {
        return res.status(400).json({ error: 'Hibás dátumtartomány. A dátumok formátuma ÉÉÉÉ-HH-NN.' });
    }
    req.idoszak = { tol: tol || '1000-01-01', ig: ig || '9999-12-31' };
    next();
}

auth.get('/szabad-idopontok', bejelentkezestIgenyel, idoszak, async (req, res) => {
    const [sorok] = await db.execute(
        `SELECT sz.id, sz.tanar_id, tanar.nev AS tanar_nev, sz.datum, sz.kezdete, sz.vege, sz.tipus
         FROM idopont sz JOIN tanar ON tanar.id = sz.tanar_id
         WHERE sz.diak_id IS NULL AND sz.datum BETWEEN ? AND ?
         ORDER BY sz.datum, sz.kezdete, sz.id`,
        [req.idoszak.tol, req.idoszak.ig]
    );
    res.json({ data: sorok });
});

auth.get('/sajat-idopontok', bejelentkezestIgenyel, idoszak, async (req, res) => {
    const [sorok] = await db.execute(
        `SELECT idopont.id, idopont.tanar_id, tanar.nev AS tanar_nev,
                idopont.datum, idopont.kezdete, idopont.vege, idopont.tipus
         FROM fiok_diak JOIN idopont ON idopont.diak_id = fiok_diak.diak_id
         JOIN tanar ON tanar.id = idopont.tanar_id
         WHERE fiok_diak.fiok_id = ? AND idopont.datum BETWEEN ? AND ?
         ORDER BY idopont.datum, idopont.kezdete, idopont.id`,
        [req.fiok.id, req.idoszak.tol, req.idoszak.ig]
    );
    res.json({ data: sorok });
});

auth.get('/havi-osszesites', bejelentkezestIgenyel, async (req, res) => {
    const honap = req.query.honap;
    if (typeof honap !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(honap) || honap < '1000-01') {
        return res.status(400).json({ error: 'Add meg a hónapot ÉÉÉÉ-HH formátumban.' });
    }
    const elsoNap = honap + '-01';
    const [[sor]] = await db.execute(
        `SELECT COUNT(*) AS orak_szama,
                COALESCE(SUM(TIME_TO_SEC(TIMEDIFF(idopont.vege, idopont.kezdete)) / 60), 0) AS percek
         FROM fiok_diak JOIN idopont ON idopont.diak_id = fiok_diak.diak_id
         WHERE fiok_diak.fiok_id = ? AND idopont.datum >= ?
           AND idopont.datum <= LAST_DAY(?)`,
        [req.fiok.id, elsoNap, elsoNap]
    );
    res.json({ data: { honap, orak_szama: sor.orak_szama, percek: Number(sor.percek), osszeg: null } });
});

const naptarTantargyak = ['matematika', 'fizika', 'kemia', 'informatika', 'magyar', 'tortenelem', 'angol', 'nemet', 'egyeb'];
const naptarCelok = ['felzarkoztatas', 'felveteli', 'erettsegi', 'emelt_erettsegi', 'vizsga', 'egyetem', 'egyeb'];

auth.get('/naptar', bejelentkezestIgenyel, idoszak, async (req, res) => {
    const [[kapcsolat]] = await db.execute(
        `SELECT ra.szerepkor, fd.diak_id, ft.tanar_id
         FROM regisztracios_adatok ra
         LEFT JOIN fiok_diak fd ON fd.fiok_id = ra.fiok_id
         LEFT JOIN fiok_tanar ft ON ft.fiok_id = ra.fiok_id
         WHERE ra.fiok_id = ?`, [req.fiok.id]
    );
    if (!kapcsolat) return res.status(403).json({ error: req.fiok.jelentkezes_allapot === 'pending'
        ? 'A tanári jelentkezésed elbírálás alatt áll. A naptárt a jóváhagyás után használhatod.'
        : 'A fiókhoz nincs hozzárendelve szerepkör.' });
    if ((kapcsolat.szerepkor === 'tanar' && !kapcsolat.tanar_id) ||
        (kapcsolat.szerepkor === 'diak' && !kapcsolat.diak_id)) {
        return res.status(409).json({ error: 'A fiók nincs összekapcsolva tanári vagy diák adatokkal.' });
    }
    const [idopontok] = await db.execute(
        `SELECT i.id, i.datum, i.kezdete, i.vege, i.tipus, i.diak_id, i.tanar_id,
                t.nev AS tanar_nev, d.nev AS diak_nev, r.tantargy,
                TIMESTAMP(i.datum, i.kezdete) > NOW() AS jovobeli,
                EXISTS (SELECT 1 FROM fiok_tanar ft WHERE ft.tanar_id = i.tanar_id) AS tanarnak_van_fiokja,
                (SELECT GROUP_CONCAT(c.cel ORDER BY c.cel SEPARATOR ',')
                 FROM idopont_cel c WHERE c.idopont_id = i.id) AS celok
         FROM idopont i JOIN tanar t ON t.id = i.tanar_id
         LEFT JOIN diak d ON d.id = i.diak_id
         LEFT JOIN idopont_reszletek r ON r.idopont_id = i.id
         WHERE i.datum BETWEEN ? AND ?
           AND ((? = 'tanar' AND i.tanar_id = ?) OR
                (? = 'diak' AND (i.diak_id = ? OR i.diak_id IS NULL)))
         ORDER BY i.datum, i.kezdete, i.id`,
        [req.idoszak.tol, req.idoszak.ig, kapcsolat.szerepkor, kapcsolat.tanar_id,
         kapcsolat.szerepkor, kapcsolat.diak_id]
    );
    for (const idopont of idopontok) {
        idopont.celok = idopont.celok ? idopont.celok.split(',') : [];
    }
    res.json({ data: { szerepkor: kapcsolat.szerepkor, idopontok } });
});

auth.post('/naptar/idopont', bejelentkezestIgenyel, async (req, res) => {
    if (!require('./tanari-jogosultsag')(req.fiok)) return res.status(403).json({ error: 'Szabad időpontot jóváhagyott tanár hozhat létre.' });
    const { datum, kezdete, vege, tipus, tantargy, celok } = req.body || {};
    if (!datumHelyes(datum) || typeof kezdete !== 'string' || typeof vege !== 'string' ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(kezdete) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(vege) ||
        kezdete >= vege || !['online', 'jelenléti'].includes(tipus)) {
        return res.status(400).json({ error: 'Add meg az érvényes dátumot, időpontot és óratípust.' });
    }
    const vanReszlet = tantargy !== undefined || celok !== undefined;
    if (vanReszlet && (!naptarTantargyak.includes(tantargy) || !Array.isArray(celok) ||
        celok.length === 0 || celok.length > naptarCelok.length ||
        new Set(celok).size !== celok.length || !celok.every(cel => naptarCelok.includes(cel)))) {
        return res.status(400).json({ error: 'Válassz tantárgyat és legalább egy célt.' });
    }
    const kapcsolat = await db.getConnection();
    try {
        await kapcsolat.beginTransaction();
        const [[tanar]] = await kapcsolat.execute(
            'SELECT tanar_id FROM fiok_tanar WHERE fiok_id = ? FOR UPDATE', [req.fiok.id]
        );
        if (!tanar) {
            await kapcsolat.rollback();
            return res.status(403).json({ error: 'Szabad időpontot tanár hozhat létre.' });
        }
        const [[ido]] = await kapcsolat.execute('SELECT TIMESTAMP(?, ?) > NOW() AS jovobeli', [datum, kezdete]);
        if (!ido.jovobeli) {
            await kapcsolat.rollback();
            return res.status(400).json({ error: 'Csak jövőbeli időpontot adhatsz meg.' });
        }
        const [[utkozes]] = await kapcsolat.execute(
            'SELECT id FROM idopont WHERE tanar_id = ? AND datum = ? AND CAST(kezdete AS TIME) < CAST(? AS TIME) AND CAST(vege AS TIME) > CAST(? AS TIME) LIMIT 1',
            [tanar.tanar_id, datum, vege, kezdete]
        );
        if (utkozes) {
            await kapcsolat.rollback();
            return res.status(409).json({ error: 'Ebben az időszakban már van időpontod.' });
        }
        const [eredmeny] = await kapcsolat.execute(
            'INSERT INTO idopont (tanar_id, diak_id, datum, kezdete, vege, tipus) VALUES (?, NULL, ?, ?, ?, ?)',
            [tanar.tanar_id, datum, kezdete, vege, tipus]
        );
        if (vanReszlet) {
            await kapcsolat.execute('INSERT INTO idopont_reszletek (idopont_id, tantargy) VALUES (?, ?)', [eredmeny.insertId, tantargy]);
            for (const cel of celok) {
                await kapcsolat.execute('INSERT INTO idopont_cel (idopont_id, cel) VALUES (?, ?)', [eredmeny.insertId, cel]);
            }
        }
        await kapcsolat.commit();
        res.status(201).json({ data: { id: eredmeny.insertId } });
    } catch (hiba) {
        await kapcsolat.rollback();
        throw hiba;
    } finally {
        kapcsolat.release();
    }
});

auth.post('/naptar/foglalas', bejelentkezestIgenyel, async (req, res) => {
    const id = req.body?.id;
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
        return res.status(400).json({ error: 'Hibás időpont.' });
    }
    const kapcsolat = await db.getConnection();
    try {
        await kapcsolat.beginTransaction();
        const [[diak]] = await kapcsolat.execute(
            'SELECT diak_id FROM fiok_diak WHERE fiok_id = ? FOR UPDATE',
            [req.fiok.id]
        );
        if (!diak) {
            await kapcsolat.rollback();
            return res.status(403).json({ error: 'Időpontot diák foglalhat.' });
        }

        await kapcsolat.execute('SELECT id FROM diak WHERE id = ? FOR UPDATE', [diak.diak_id]);
        const [[idopont]] = await kapcsolat.execute(
            `SELECT id, datum, kezdete, vege, diak_id,
                    TIMESTAMP(datum, kezdete) > NOW() AS jovobeli
             FROM idopont WHERE id = ? FOR UPDATE`,
            [id]
        );
        if (!idopont || idopont.diak_id !== null || !idopont.jovobeli) {
            await kapcsolat.rollback();
            return res.status(409).json({ error: 'Ez az időpont már nem foglalható.' });
        }

        const [[utkozes]] = await kapcsolat.execute(
            `SELECT id FROM idopont
             WHERE diak_id = ? AND datum = ?
               AND CAST(kezdete AS TIME) < CAST(? AS TIME)
               AND CAST(vege AS TIME) > CAST(? AS TIME)
             LIMIT 1 FOR UPDATE`,
            [diak.diak_id, idopont.datum, idopont.vege, idopont.kezdete]
        );
        if (utkozes) {
            await kapcsolat.rollback();
            return res.status(409).json({ error: 'Erre az időszakra már van foglalásod.' });
        }

        const [eredmeny] = await kapcsolat.execute(
            'UPDATE idopont SET diak_id = ? WHERE id = ? AND diak_id IS NULL AND TIMESTAMP(datum, kezdete) > NOW()',
            [diak.diak_id, id]
        );
        if (!eredmeny.affectedRows) {
            await kapcsolat.rollback();
            return res.status(409).json({ error: 'Ez az időpont már nem foglalható.' });
        }
        await kapcsolat.commit();
        res.json({ data: { id } });
    } catch (hiba) {
        await kapcsolat.rollback();
        throw hiba;
    } finally {
        kapcsolat.release();
    }
});
auth.post('/kijelentkezes', async (req, res) => {
    const token = munkamenetToken(req);
    if (token) {
        await db.execute('DELETE FROM munkamenet WHERE token_lenyomat = ?', [tokenLenyomat(token)]);
    }
    res.clearCookie(cookieNev, cookieBeallitasok).status(204).end();
});

module.exports = auth;
