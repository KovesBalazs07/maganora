const db = require('../db');

module.exports = function chatVegpontok(auth, belepes) {
    const beszelgetesekLekerdezese = async (req, res) => {
        const [sorok] = await db.execute(
            `SELECT b.id, CASE WHEN b.diak_fiok_id = ? THEN COALESCE(p.megjelenitett_nev, t.nev) ELSE d.nev END AS partner_nev,
              (SELECT u.szoveg FROM uzenet u WHERE u.beszelgetes_id = b.id ORDER BY u.id DESC LIMIT 1) AS utolso_uzenet,
              (SELECT u.elkuldve FROM uzenet u WHERE u.beszelgetes_id = b.id ORDER BY u.id DESC LIMIT 1) AS utolso_idopont
       FROM beszelgetes b JOIN fiok d ON d.id = b.diak_fiok_id JOIN fiok t ON t.id = b.tanar_fiok_id
       LEFT JOIN fiok_tanar ft ON ft.fiok_id = t.id LEFT JOIN tanari_profil p ON p.tanar_id = ft.tanar_id
       WHERE b.diak_fiok_id = ? OR b.tanar_fiok_id = ?
       ORDER BY COALESCE(utolso_idopont, b.letrehozva) DESC, b.id DESC`,
            [req.fiok.id, req.fiok.id, req.fiok.id],
        );
        res.json({ data: sorok });
    };
    // Felsorolja a felhasználó beszélgetéseit.
    auth.get('/beszelgetesek', belepes, beszelgetesekLekerdezese);

    const beszelgetesLetrehozasa = async (req, res) => {
        if (req.fiok.szerepkor !== 'diak')
            return res
                .status(403)
                .json({ error: 'Beszélgetést a diák kezdeményezhet a tanár adatlapjáról.' });
        const tanarId = req.body?.tanar_id;
        if (!Number.isInteger(tanarId) || tanarId < 1 || tanarId > 2147483647)
            return res.status(400).json({ error: 'Érvénytelen tanári adatlap.' });
        const [tanarok] = await db.execute(
            `SELECT ft.fiok_id FROM fiok_tanar ft LEFT JOIN tanari_profil p ON p.tanar_id = ft.tanar_id
       WHERE ft.tanar_id = ? AND (p.publikus = 1 OR EXISTS (
         SELECT 1 FROM idopont i JOIN fiok_diak fd ON fd.diak_id = i.diak_id
         WHERE i.tanar_id = ft.tanar_id AND fd.fiok_id = ?
       ) OR EXISTS (
         SELECT 1 FROM beszelgetes b WHERE b.tanar_fiok_id = ft.fiok_id AND b.diak_fiok_id = ?
       ))`,
            [tanarId, req.fiok.id, req.fiok.id],
        );
        const tanar = tanarok[0];
        if (!tanar) return res.status(404).json({ error: 'A tanár adatlapja nem található.' });
        const [eredmeny] = await db.execute(
            `INSERT INTO beszelgetes (diak_fiok_id, tanar_fiok_id)
            VALUES (?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
            [req.fiok.id, tanar.fiok_id],
        );
        res.json({ data: { id: eredmeny.insertId } });
    };
    // Megnyitja vagy létrehozza a diák és a tanár beszélgetését.
    auth.post('/beszelgetesek', belepes, beszelgetesLetrehozasa);

    async function resztvevo(req, res, next) {
        if (!/^[1-9]\d*$/.test(req.params.id) || Number(req.params.id) > 2147483647)
            return res.status(404).json({ error: 'A beszélgetés nem található.' });
        const [resztvevok] = await db.execute(
            `SELECT id
            FROM beszelgetes
            WHERE id = ? AND (diak_fiok_id = ? OR tanar_fiok_id = ?)`,
            [req.params.id, req.fiok.id, req.fiok.id],
        );
        if (resztvevok.length === 0) return res.status(404).json({ error: 'A beszélgetés nem található.' });
        next();
    }

    const uzenetekLekerdezese = async (req, res) => {
        const [uzenetek] = await db.execute(
            `SELECT id, kuldo_fiok_id, szoveg, elkuldve FROM
       (SELECT id, kuldo_fiok_id, szoveg, elkuldve FROM uzenet WHERE beszelgetes_id = ? ORDER BY id DESC LIMIT 200) AS legutobbi
       ORDER BY id`,
            [req.params.id],
        );
        res.json({ data: uzenetek });
    };
    // Lekéri a beszélgetés legutóbbi üzeneteit.
    auth.get('/beszelgetesek/:id/uzenetek', belepes, resztvevo, uzenetekLekerdezese);

    const uzenetKuldes = async (req, res) => {
        const szoveg = req.body?.szoveg;
        if (
            typeof szoveg !== 'string' ||
            !szoveg.trim() ||
            szoveg.trim().length > 2000
        )
            return res
                .status(400)
                .json({ error: 'Az üzenet legfeljebb 2000 karakter lehet, és nem lehet üres.' });
        const [eredmeny] = await db.execute(
            'INSERT INTO uzenet (beszelgetes_id, kuldo_fiok_id, szoveg) VALUES (?, ?, ?)',
            [req.params.id, req.fiok.id, szoveg.trim()],
        );
        res.status(201).json({ data: { id: eredmeny.insertId } });
    };
    // Elmenti a beszélgetés új üzenetét.
    auth.post('/beszelgetesek/:id/uzenetek', belepes, resztvevo, uzenetKuldes);
};
