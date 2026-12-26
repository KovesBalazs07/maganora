const db = require('../db');
const dontes = require('./jelentkezes-dontes');
const mezok =
    'j.fiok_id, f.nev, j.tantargyak, j.tapasztalat_leiras, j.letrehozva, (SELECT COUNT(*) FROM jelentkezes_dokumentum d WHERE d.fiok_id=j.fiok_id) AS dokumentumok_szama';
const alap = ' FROM tanari_jelentkezes j JOIN fiok f ON f.id=j.fiok_id ';
module.exports = (auth, belepes) => {
    const admin = (req, res, next) =>
        req.fiok.admin
            ? next()
            : res.status(403).json({ error: 'Ehhez adminisztrátori jogosultság szükséges.' });
    const jelentkezesekLekerdezese = async (req, res) => {
        const [data] = await db.execute(
            `SELECT ${mezok} ${alap} WHERE j.allapot='pending' ORDER BY j.letrehozva,j.fiok_id`,
        );
        res.json({ data });
    };
    // Lekéri az elbírálásra váró tanári jelentkezéseket.
    auth.get('/admin/jelentkezesek', belepes, admin, jelentkezesekLekerdezese);
    const jelentkezesLekerdezese = async (req, res) => {
        if (!/^[1-9]\d{0,9}$/.test(req.params.id) || Number(req.params.id) > 2147483647)
            return res.status(404).json({ error: 'A jelentkezés nem található.' });
        const [data] = await db.execute(`SELECT ${mezok} ${alap} WHERE j.fiok_id=? AND j.allapot='pending'`, [
            req.params.id,
        ]);
        if (!data.length) return res.status(404).json({ error: 'A jelentkezés nem található.' });
        res.json({ data: data[0] });
    };
    // Lekéri egy függő tanári jelentkezés adatait.
    auth.get('/admin/jelentkezesek/:id', belepes, admin, jelentkezesLekerdezese);
    const jelentkezesDokumentumanakLekerdezese = async (req, res) => {
        if (
            !/^[1-9]\d{0,9}$/.test(req.params.id) ||
            Number(req.params.id) > 2147483647 ||
            !['igazolvany', 'vegzettseg'].includes(req.params.tipus)
        )
            return res.status(404).end();
        const [[dokumentum]] = await db.execute(
            `SELECT d.mime, d.adat
            FROM jelentkezes_dokumentum d
            JOIN tanari_jelentkezes j ON j.fiok_id=d.fiok_id
            WHERE d.fiok_id=? AND d.tipus=? AND j.allapot='pending'`,
            [req.params.id, req.params.tipus],
        );
        if (!dokumentum) return res.status(404).end();
        res.set({
            'Content-Type': dokumentum.mime,
            'Content-Disposition': 'inline',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
            'Cache-Control': 'private, no-store',
        }).send(dokumentum.adat);
    };
    // Megnyitja a jelentkezés kiválasztott dokumentumát.
    auth.get(
        '/admin/jelentkezesek/:id/dokumentum/:tipus',
        belepes,
        admin,
        jelentkezesDokumentumanakLekerdezese,
    );
    const jelentkezesElbiralasa = async (req, res) => {
        if (
            !/^[1-9]\d{0,9}$/.test(req.params.id) ||
            Number(req.params.id) > 2147483647
        )
            return res.status(400).json({ error: 'Érvénytelen azonosító.' });
        try {
            await dontes(Number(req.params.id), req.body?.muvelet, `fiok:${req.fiok.id}`);
        } catch (hiba) {
            if (hiba.status) return res.status(hiba.status).json({ error: hiba.message });
            throw hiba;
        }
        res.json({ data: { sikeres: true } });
    };
    // Rögzíti az adminisztrátor döntését a jelentkezésről.
    auth.post('/admin/jelentkezesek/:id/dontes', belepes, admin, jelentkezesElbiralasa);
};
