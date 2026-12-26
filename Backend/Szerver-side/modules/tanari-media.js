const express = require('express');
const multer = require('multer');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const db = require('../db');
const gyoker = path.resolve(process.env.MEDIA_DIR || path.join(__dirname, '..', 'uploads'));
fs.mkdirSync(gyoker, { recursive: true });
const korlatok = { profilkep: 5 * 1024 * 1024, video: 100 * 1024 * 1024, oklevel: 10 * 1024 * 1024 };
const storage = multer.diskStorage({
    destination: gyoker,
    filename: (req, file, cb) => cb(null, randomUUID()),
});
const hiba = (res, status, szoveg) => res.status(status).json({ error: szoveg });
const torol = (fajl) => {
    if (
        typeof fajl !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(fajl)
    )
        return Promise.resolve();

    return fsp.unlink(path.join(gyoker, fajl)).catch((e) => {
        if (e.code !== 'ENOENT') console.error('Média törlése sikertelen:', e.code);
    });
};
async function formatum(fajl) {
    const megnyitottFajl = await fsp.open(fajl, 'r');
    const fejlec = Buffer.alloc(4096);
    let beolvasottMeret;
    try {
        const eredmeny = await megnyitottFajl.read(fejlec, 0, fejlec.length, 0);
        beolvasottMeret = eredmeny.bytesRead;
    } finally {
        await megnyitottFajl.close();
    }
    if (beolvasottMeret >= 8 && fejlec.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
        return 'image/png';
    if (beolvasottMeret >= 3 && fejlec[0] === 255 && fejlec[1] === 216 && fejlec[2] === 255)
        return 'image/jpeg';
    if (
        beolvasottMeret >= 12 &&
        fejlec.toString('ascii', 0, 4) === 'RIFF' &&
        fejlec.toString('ascii', 8, 12) === 'WEBP'
    )
        return 'image/webp';
    if (
        beolvasottMeret >= 12 &&
        fejlec.toString('ascii', 4, 8) === 'ftyp' &&
        ['isom', 'iso2', 'iso3', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'M4V ', 'dash'].includes(
            fejlec.toString('ascii', 8, 12),
        )
    )
        return 'video/mp4';
    if (
        beolvasottMeret >= 12 &&
        fejlec.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) &&
        fejlec.subarray(4, beolvasottMeret).includes(Buffer.from('webm'))
    )
        return 'video/webm';
    return null;
}
function feltoltes(req, res, next) {
    const tipus = req.params.tipus;
    if (!Object.hasOwn(korlatok, tipus)) return hiba(res, 400, 'Ismeretlen fájltípus.');
    multer({ storage, limits: { fileSize: korlatok[tipus], files: 1, fields: 4, fieldSize: 2048 } }).single(
        'fajl',
    )(req, res, (err) => {
        if (err)
            return hiba(
                res,
                400,
                err.code === 'LIMIT_FILE_SIZE'
                    ? 'A fájl meghaladja a megengedett méretet.'
                    : 'A feltöltés nem sikerült. Ellenőrizd a kiválasztott fájlt.',
            );
        next();
    });
}
async function kepKuldes(req, res, nyilvanos) {
    if (!/^[1-9]\d{0,9}$/.test(req.params.id) || Number(req.params.id) > 2147483647) return hiba(res, 404, 'A fájl nem található.');
    let sql;
    let parameterek;
    if (nyilvanos) {
        sql = `SELECT m.fajlnev, m.mime
           FROM tanari_media m
           JOIN tanari_profil p ON p.tanar_id = m.tanar_id AND p.publikus = 1
           WHERE m.id = ?`;
        parameterek = [req.params.id];
    } else {
        sql = 'SELECT fajlnev, mime FROM tanari_media WHERE id = ? AND tanar_id = ?';
        parameterek = [req.params.id, req.tanarId];
    }
    const [fajlok] = await db.execute(sql, parameterek);
    const fajl = fajlok[0];
    if (!fajl || !/^[0-9a-f-]{36}$/.test(fajl.fajlnev)) return hiba(res, 404, 'A fájl nem található.');
    res.set({
        'Content-Type': fajl.mime,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'inline',
    });
    res.sendFile(path.join(gyoker, fajl.fajlnev), { dotfiles: 'deny' }, (err) => {
        if (err && !res.headersSent) hiba(res, 404, 'A fájl nem található.');
    });
}
const nyilvanos = express.Router();
// Megnyitja a megadott médiafájlt a megfelelő jogosultsággal.
nyilvanos.get('/media/:id', (req, res) => kepKuldes(req, res, true));
const nyilvanosMediaLekerdezese = async (req, res) => {
    if (!/^[1-9]\d{0,9}$/.test(req.params.id) || Number(req.params.id) > 2147483647) return hiba(res, 404, 'Az adatlap nem található.');
    const [[profil]] = await db.execute(
        'SELECT tanar_id FROM tanari_profil WHERE tanar_id = ? AND publikus = 1',
        [req.params.id],
    );
    if (!profil) return hiba(res, 404, 'Az adatlap nem található.');
    const [rows] = await db.execute(
        `SELECT id, tipus, cim, leiras, sorrend
            FROM tanari_media
            WHERE tanar_id = ?
            ORDER BY sorrend,id`,
        [req.params.id],
    );
    res.set('Cache-Control', 'no-store').json({ data: rows });
};
// Felsorolja a nyilvános tanári adatlap médiafájljait.
nyilvanos.get('/tanarok/:id/media', nyilvanosMediaLekerdezese);
function sajat(auth, belepes) {
    async function tanar(req, res, next) {
        if (!require('./tanari-jogosultsag')(req.fiok))
            return hiba(res, 403, 'Feltöltést csak jóváhagyott tanár kezelhet.');
        const [[row]] = await db.execute('SELECT tanar_id FROM fiok_tanar WHERE fiok_id = ?', [req.fiok.id]);
        if (!row) return hiba(res, 403, 'A fiókhoz nem tartozik tanári rekord.');
        req.tanarId = row.tanar_id;
        next();
    }
    const sajatMediaLekerdezese = async (req, res) => {
        const [rows] = await db.execute(
            `SELECT id, tipus, cim, leiras, sorrend
            FROM tanari_media
            WHERE tanar_id = ?
            ORDER BY sorrend,id`,
            [req.tanarId],
        );
        res.json({ data: rows });
    };
    // Felsorolja a tanár saját médiafájljait.
    auth.get('/media', belepes, tanar, sajatMediaLekerdezese);
    // Megnyitja a megadott médiafájlt a megfelelő jogosultsággal.
    auth.get('/media/:id', belepes, tanar, (req, res) => kepKuldes(req, res, false));
    const mediaFeltoltese = async (req, res) => {
        if (!req.file) return hiba(res, 400, 'Válassz egy fájlt.');
        const uj = req.file.filename;
        let siker = false;
        let regi = [];
        try {
            const mime = await formatum(req.file.path);
            const kep = ['image/jpeg', 'image/png', 'image/webp'];
            const video = ['video/mp4', 'video/webm'];
            if (!(req.params.tipus === 'video' ? video : kep).includes(mime))
                return hiba(res, 400, 'A fájl tartalma nem támogatott formátumú.');
            const cim = typeof req.body?.cim === 'string' ? req.body.cim.trim() : '';
            const leiras = typeof req.body?.leiras === 'string' ? req.body.leiras.trim() : '';

            if (cim.length > 150 || leiras.length > 500) {
                return hiba(res, 400, 'A cím vagy a leírás túl hosszú.');
            }
            if (req.params.tipus === 'oklevel' && (req.body.jovahagyas !== 'true' || !cim)) {
                return hiba(
                    res,
                    400,
                    'Add meg az oklevél címét és erősítsd meg a közzétételi jogosultságot.',
                );
            }
            const c = await db.getConnection();
            try {
                await c.beginTransaction();
                await c.execute('SELECT id FROM tanar WHERE id = ? FOR UPDATE', [req.tanarId]);
                if (req.params.tipus === 'oklevel') {
                    const [[{ db: darab }]] = await c.execute(
                        `SELECT COUNT(*) AS db
            FROM tanari_media
            WHERE tanar_id = ? AND tipus = 'oklevel'`,
                        [req.tanarId],
                    );
                    if (darab >= 10) {
                        await c.rollback();
                        return hiba(res, 400, 'Legfeljebb 10 oklevél tölthető fel.');
                    }
                } else {
                    const [old] = await c.execute(
                        'SELECT fajlnev FROM tanari_media WHERE tanar_id = ? AND tipus = ?',
                        [req.tanarId, req.params.tipus],
                    );
                    regi = old.map((x) => x.fajlnev);
                    await c.execute('DELETE FROM tanari_media WHERE tanar_id = ? AND tipus = ?', [
                        req.tanarId,
                        req.params.tipus,
                    ]);
                }
                const [insert] = await c.execute(
                    `INSERT INTO tanari_media (tanar_id,tipus,fajlnev,mime,meret,cim,leiras,sorrend)
            VALUES (?,?,?,?,?,?,?,?)`,
                    [req.tanarId, req.params.tipus, uj, mime, req.file.size, cim.trim(), leiras.trim(), 0],
                );
                await c.commit();
                siker = true;
                await Promise.all(regi.map(torol));
                res.status(201).json({ data: { id: insert.insertId } });
            } catch (e) {
                await c.rollback();
                throw e;
            } finally {
                c.release();
            }
        } finally {
            if (!siker) await torol(uj);
        }
    };
    // Feltölti a tanár kiválasztott médiafájlját.
    auth.post('/media/:tipus', belepes, tanar, feltoltes, mediaFeltoltese);
    const mediaModositasa = async (req, res) => {
        const { cim, leiras, sorrend } = req.body || {};
        if (
            !/^[1-9]\d{0,9}$/.test(req.params.id) ||
            Number(req.params.id) > 2147483647 ||
            typeof cim !== 'string' ||
            !cim.trim() ||
            cim.length > 150 ||
            typeof leiras !== 'string' ||
            leiras.length > 500 ||
            !Number.isInteger(sorrend) ||
            sorrend < 0 ||
            sorrend > 10000
        )
            return hiba(res, 400, 'Ellenőrizd a címet, a leírást és a sorrendet.');
        const [sorok] = await db.execute(
            "SELECT id FROM tanari_media WHERE id = ? AND tanar_id = ? AND tipus = 'oklevel'",
            [req.params.id, req.tanarId]
        );

        if (!sorok.length) return hiba(res, 404, 'Az oklevél nem található.');

        await db.execute(
            "UPDATE tanari_media SET cim=?, leiras=?, sorrend=? WHERE id=? AND tanar_id=? AND tipus='oklevel'",
            [cim.trim(), leiras.trim(), sorrend, req.params.id, req.tanarId]
        );

        res.json({ data: { id: Number(req.params.id) } });
    };
    // Módosítja egy saját oklevél adatait.
    auth.put('/media/:id', belepes, tanar, mediaModositasa);
    const mediaTorlese = async (req, res) => {
        if (!/^[1-9]\d{0,9}$/.test(req.params.id) || Number(req.params.id) > 2147483647)
            return hiba(res, 404, 'A fájl nem található.');
        const [rows] = await db.execute('SELECT fajlnev FROM tanari_media WHERE id=? AND tanar_id=?', [
            req.params.id,
            req.tanarId,
        ]);
        if (!rows.length) return hiba(res, 404, 'A fájl nem található.');
        await db.execute('DELETE FROM tanari_media WHERE id=? AND tanar_id=?', [req.params.id, req.tanarId]);
        await torol(rows[0].fajlnev);
        res.status(204).end();
    };
    // Törli a tanár egyik saját médiafájlját.
    auth.delete('/media/:id', belepes, tanar, mediaTorlese);
}
module.exports = { nyilvanos, sajat };
