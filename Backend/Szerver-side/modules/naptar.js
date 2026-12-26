const db = require('../db');

function datumHelyes(datum) {
    if (typeof datum !== 'string') return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || datum < '1000-01-01') return false;
    const beolvasottDatum = new Date(datum + 'T00:00:00Z');
    if (Number.isNaN(beolvasottDatum.getTime())) return false;
    return beolvasottDatum.toISOString().slice(0, 10) === datum;
}

function idoszak(req, res, next) {
    const { tol, ig } = req.query;
    if (
        (tol !== undefined && !datumHelyes(tol)) ||
        (ig !== undefined && !datumHelyes(ig)) ||
        (tol && ig && tol > ig)
    ) {
        return res.status(400).json({ error: 'Hibás dátumtartomány. A dátumok formátuma ÉÉÉÉ-HH-NN.' });
    }
    req.idoszak = { tol: tol || '1000-01-01', ig: ig || '9999-12-31' };
    next();
}

const naptarTantargyak = [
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
const naptarCelok = [
    'felzarkoztatas',
    'felveteli',
    'erettsegi',
    'emelt_erettsegi',
    'vizsga',
    'egyetem',
    'egyeb',
];

const szabadIdopontokLekerdezese = async (req, res) => {
    const [sorok] = await db.execute(
        `SELECT sz.id, sz.tanar_id, tanar.nev AS tanar_nev, sz.datum, sz.kezdete, sz.vege, sz.tipus
         FROM idopont sz JOIN tanar ON tanar.id = sz.tanar_id
         WHERE sz.diak_id IS NULL AND sz.datum BETWEEN ? AND ?
         ORDER BY sz.datum, sz.kezdete, sz.id`,
        [req.idoszak.tol, req.idoszak.ig],
    );
    res.json({ data: sorok });
};

const sajatIdopontokLekerdezese = async (req, res) => {
    if (req.fiok.szerepkor !== 'diak') {
        return res.status(403).json({ error: 'Ezt az adatot csak diák kérheti le.' });
    }
    const [sorok] = await db.execute(
        `SELECT idopont.id, idopont.tanar_id, tanar.nev AS tanar_nev,
                idopont.datum, idopont.kezdete, idopont.vege, idopont.tipus
         FROM fiok_diak JOIN idopont ON idopont.diak_id = fiok_diak.diak_id
         JOIN tanar ON tanar.id = idopont.tanar_id
         WHERE fiok_diak.fiok_id = ? AND idopont.datum BETWEEN ? AND ?
         ORDER BY idopont.datum, idopont.kezdete, idopont.id`,
        [req.fiok.id, req.idoszak.tol, req.idoszak.ig],
    );
    res.json({ data: sorok });
};

const haviOsszesitesLekerdezese = async (req, res) => {
    if (req.fiok.szerepkor !== 'diak') {
        return res.status(403).json({ error: 'Ezt az adatot csak diák kérheti le.' });
    }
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
        [req.fiok.id, elsoNap, elsoNap],
    );
    res.json({ data: { honap, orak_szama: sor.orak_szama, percek: Number(sor.percek), osszeg: null } });
};

const naptarLekerdezese = async (req, res) => {
    const [[kapcsolat]] = await db.execute(
        `SELECT ra.szerepkor, fd.diak_id, ft.tanar_id
         FROM regisztracios_adatok ra
         LEFT JOIN fiok_diak fd ON fd.fiok_id = ra.fiok_id
         LEFT JOIN fiok_tanar ft ON ft.fiok_id = ra.fiok_id
         WHERE ra.fiok_id = ?`,
        [req.fiok.id],
    );
    if (!kapcsolat)
        return res.status(403).json({
            error:
                req.fiok.jelentkezes_allapot === 'pending'
                    ? 'A tanári jelentkezésed elbírálás alatt áll. A naptárt a jóváhagyás után használhatod.'
                    : 'A fiókhoz nincs hozzárendelve szerepkör.',
        });
    if (
        (kapcsolat.szerepkor === 'tanar' && !kapcsolat.tanar_id) ||
        (kapcsolat.szerepkor === 'diak' && !kapcsolat.diak_id)
    ) {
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
        [
            req.idoszak.tol,
            req.idoszak.ig,
            kapcsolat.szerepkor,
            kapcsolat.tanar_id,
            kapcsolat.szerepkor,
            kapcsolat.diak_id,
        ],
    );
    for (const idopont of idopontok) {
        idopont.celok = idopont.celok ? idopont.celok.split(',') : [];
    }
    res.json({ data: { szerepkor: kapcsolat.szerepkor, idopontok } });
};

const idopontLetrehozasa = async (req, res) => {
    if (!require('./tanari-jogosultsag')(req.fiok))
        return res.status(403).json({ error: 'Szabad időpontot jóváhagyott tanár hozhat létre.' });
    const { datum, kezdete, vege, tipus, tantargy, celok } = req.body || {};
    if (
        !datumHelyes(datum) ||
        typeof kezdete !== 'string' ||
        typeof vege !== 'string' ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(kezdete) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(vege) ||
        kezdete >= vege ||
        !['online', 'jelenléti'].includes(tipus)
    ) {
        return res.status(400).json({ error: 'Add meg az érvényes dátumot, időpontot és óratípust.' });
    }
    const vanReszlet = tantargy !== undefined || celok !== undefined;
    if (
        vanReszlet &&
        (!naptarTantargyak.includes(tantargy) ||
            !Array.isArray(celok) ||
            celok.length === 0 ||
            celok.length > naptarCelok.length ||
            new Set(celok).size !== celok.length ||
            !celok.every((cel) => naptarCelok.includes(cel)))
    ) {
        return res.status(400).json({ error: 'Válassz tantárgyat és legalább egy célt.' });
    }
    const kapcsolat = await db.getConnection();
    try {
        await kapcsolat.beginTransaction();
        const [[tanar]] = await kapcsolat.execute(
            'SELECT tanar_id FROM fiok_tanar WHERE fiok_id = ? FOR UPDATE',
            [req.fiok.id],
        );
        if (!tanar) {
            await kapcsolat.rollback();
            return res.status(403).json({ error: 'Szabad időpontot tanár hozhat létre.' });
        }
        const [[ido]] = await kapcsolat.execute('SELECT TIMESTAMP(?, ?) > NOW() AS jovobeli', [
            datum,
            kezdete,
        ]);
        if (!ido.jovobeli) {
            await kapcsolat.rollback();
            return res.status(400).json({ error: 'Csak jövőbeli időpontot adhatsz meg.' });
        }
        const [[utkozes]] = await kapcsolat.execute(
            `SELECT id
            FROM idopont
            WHERE tanar_id = ? AND datum = ? AND CAST(kezdete AS TIME) < CAST(? AS TIME) AND CAST(vege AS TIME) > CAST(? AS TIME) LIMIT 1`,
            [tanar.tanar_id, datum, vege, kezdete],
        );
        if (utkozes) {
            await kapcsolat.rollback();
            return res.status(409).json({ error: 'Ebben az időszakban már van időpontod.' });
        }
        const [eredmeny] = await kapcsolat.execute(
            `INSERT INTO idopont (tanar_id, diak_id, datum, kezdete, vege, tipus)
            VALUES (?, NULL, ?, ?, ?, ?)`,
            [tanar.tanar_id, datum, kezdete, vege, tipus],
        );
        if (vanReszlet) {
            await kapcsolat.execute('INSERT INTO idopont_reszletek (idopont_id, tantargy) VALUES (?, ?)', [
                eredmeny.insertId,
                tantargy,
            ]);
            for (const cel of celok) {
                await kapcsolat.execute('INSERT INTO idopont_cel (idopont_id, cel) VALUES (?, ?)', [
                    eredmeny.insertId,
                    cel,
                ]);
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
};

const idopontFoglalasa = async (req, res) => {
    const id = req.body?.id;

    if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
        return res.status(400).json({ error: 'Hibás időpontazonosító.' });
    }

    if (req.fiok.szerepkor !== 'diak') {
        return res.status(403).json({ error: 'Időpontot csak diák foglalhat.' });
    }
    const kapcsolat = await db.getConnection();
    try {
        await kapcsolat.beginTransaction();
        const [[diak]] = await kapcsolat.execute(
            'SELECT diak_id FROM fiok_diak WHERE fiok_id = ? FOR UPDATE',
            [req.fiok.id],
        );
        if (!diak) {
            await kapcsolat.rollback();
            return res.status(403).json({ error: 'Időpontot diák foglalhat.' });
        }

        await kapcsolat.execute('SELECT id FROM diak WHERE id = ? FOR UPDATE', [diak.diak_id]);
        const [[idopont]] = await kapcsolat.execute(
            `SELECT datum, kezdete, vege, diak_id,
                    TIMESTAMP(datum, kezdete) > NOW() AS jovobeli
             FROM idopont WHERE id = ? FOR UPDATE`,
            [id],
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
            [diak.diak_id, idopont.datum, idopont.vege, idopont.kezdete],
        );
        if (utkozes) {
            await kapcsolat.rollback();
            return res.status(409).json({ error: 'Erre az időszakra már van foglalásod.' });
        }

        const [eredmeny] = await kapcsolat.execute(
            `UPDATE idopont
            SET diak_id = ?
            WHERE id = ? AND diak_id IS NULL AND TIMESTAMP(datum, kezdete) > NOW()`,
            [diak.diak_id, id],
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
};

// A naptár útvonalai ugyanazon a /api/auth előtagon érhetők el.
module.exports = function naptarVegpontok(auth, bejelentkezestIgenyel) {
    // GET: időpontok és összesítés lekérése.
    // Lekéri a szabad időpontokat a megadott időszakban.
    auth.get('/szabad-idopontok', bejelentkezestIgenyel, idoszak, szabadIdopontokLekerdezese);
    // Lekéri a diák saját lefoglalt időpontjait.
    auth.get('/sajat-idopontok', bejelentkezestIgenyel, idoszak, sajatIdopontokLekerdezese);
    // Összesíti a diák adott havi foglalásait.
    auth.get('/havi-osszesites', bejelentkezestIgenyel, haviOsszesitesLekerdezese);
    // Lekéri a felhasználó naptárában látható időpontokat.
    auth.get('/naptar', bejelentkezestIgenyel, idoszak, naptarLekerdezese);
    // POST: szabad időpont felvétele és foglalás.
    // Létrehozza a tanár új szabad időpontját.
    auth.post('/naptar/idopont', bejelentkezestIgenyel, idopontLetrehozasa);
    // Lefoglalja a kiválasztott szabad időpontot.
    auth.post('/naptar/foglalas', bejelentkezestIgenyel, idopontFoglalasa);
};
