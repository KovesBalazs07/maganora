const { Router } = require('express');
const db = require('../db');
const router = Router();
const targyak = [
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
const celok = ['felzarkoztatas', 'felveteli', 'erettsegi', 'emelt_erettsegi', 'vizsga', 'egyetem', 'egyeb'];
const csoportok = ['altalanos', 'kozepiskolas', 'egyetemista', 'felnott'];
const mezok =
    'tanar_id, megjelenitett_nev, rovid_bemutatkozas, bemutatkozas, tantargyak, tapasztalat, oradij, forma, varos, celcsoportok, modszerek, celok, publikus';
const feldolgoz = (sor) => {
    if (!sor) return null;
    for (const kulcs of ['tantargyak', 'celcsoportok', 'celok'])
        if (typeof sor[kulcs] === 'string') sor[kulcs] = JSON.parse(sor[kulcs]);
    sor.publikus = Boolean(sor.publikus);
    return sor;
};
const szoveg = (ertek, max, kotelezo = true) => {
    if (typeof ertek !== 'string') return false;
    const tisztitott = ertek.trim();
    if (tisztitott.length > max) return false;
    return !kotelezo || tisztitott.length > 0;
};
const lista = (ertekek, lehetseges) => {
    if (!Array.isArray(ertekek) || ertekek.length === 0 || ertekek.length > lehetseges.length) return false;
    if (new Set(ertekek).size !== ertekek.length) return false;
    return ertekek.every((ertek) => lehetseges.includes(ertek));
};
const tanarokLekerdezese = async (req, res) => {
    const [sorok] = await db.execute(
        `SELECT ${mezok},
            (SELECT m.id FROM tanari_media m
             WHERE m.tanar_id = tanari_profil.tanar_id AND m.tipus = 'profilkep'
             LIMIT 1) AS profilkep_id
     FROM tanari_profil
     WHERE publikus = 1
     ORDER BY megjelenitett_nev, tanar_id`,
    );
    res.json({ data: sorok.map(feldolgoz) });
};
// Lekéri a nyilvános tanári adatlapokat.
router.get('/tanarok', tanarokLekerdezese);
const nyilvanosProfilLekerdezese = async (req, res) => {
    if (!/^[1-9]\d*$/.test(req.params.id) || Number(req.params.id) > 2147483647)
        return res.status(404).json({ error: 'A tanári adatlap nem található.' });
    const [sorok] = await db.execute(
        `SELECT ${mezok},
            (SELECT m.id FROM tanari_media m
             WHERE m.tanar_id = tanari_profil.tanar_id AND m.tipus = 'profilkep'
             LIMIT 1) AS profilkep_id
     FROM tanari_profil
     WHERE tanar_id = ? AND publikus = 1`,
        [req.params.id],
    );
    if (!sorok.length) return res.status(404).json({ error: 'A tanári adatlap nem található.' });
    res.json({ data: feldolgoz(sorok[0]) });
};
// Lekéri a kiválasztott tanár nyilvános adatlapját.
router.get('/tanarok/:id', nyilvanosProfilLekerdezese);
module.exports = {
    router,
    sajatVegpontok(auth, belepes) {
        async function tanar(req, res, next) {
            if (!require('./tanari-jogosultsag')(req.fiok))
                return res.status(403).json({ error: 'Tanári adatlapot csak jóváhagyott tanár kezelhet.' });
            const [rows] = await db.execute('SELECT tanar_id FROM fiok_tanar WHERE fiok_id = ?', [
                req.fiok.id,
            ]);
            if (!rows.length) return res.status(403).json({ error: 'A fiókhoz nem tartozik tanári rekord.' });
            req.tanarId = rows[0].tanar_id;
            next();
        }
        const sajatProfilLekerdezese = async (req, res) => {
            const [rows] = await db.execute(`SELECT ${mezok} FROM tanari_profil WHERE tanar_id = ?`, [
                req.tanarId,
            ]);
            res.json({ data: feldolgoz(rows[0]) });
        };
        // Lekéri a bejelentkezett tanár saját adatlapját.
        auth.get('/tanari-profil', belepes, tanar, sajatProfilLekerdezese);
        const sajatProfilMentese = async (req, res) => {
            const p = req.body || {};
            if (
                (p.megjelenitett_nev, 100) ||
                !szoveg(p.rovid_bemutatkozas, 300) ||
                !szoveg(p.bemutatkozas, 5000, false) ||
                !lista(p.tantargyak, targyak) ||
                !Number.isInteger(p.tapasztalat) ||
                p.tapasztalat < 0 ||
                p.tapasztalat > 100 ||
                !Number.isInteger(p.oradij) ||
                p.oradij < 0 ||
                p.oradij > 1000000 ||
                !['online', 'jelenléti', 'mindkettő'].includes(p.forma) ||
                !szoveg(p.varos, 100, p.forma !== 'online') ||
                !lista(p.celcsoportok, csoportok) ||
                !szoveg(p.modszerek, 3000, false) ||
                !lista(p.celok, celok) ||
                typeof p.publikus !== 'boolean'
            )
                return res
                    .status(400)
                    .json({ error: 'Ellenőrizd a megadott adatokat, és töltsd ki a kötelező mezőket.' });
            await db.execute(
                `INSERT INTO tanari_profil (${mezok}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE megjelenitett_nev=VALUES(megjelenitett_nev), rovid_bemutatkozas=VALUES(rovid_bemutatkozas), bemutatkozas=VALUES(bemutatkozas), tantargyak=VALUES(tantargyak), tapasztalat=VALUES(tapasztalat), oradij=VALUES(oradij), forma=VALUES(forma), varos=VALUES(varos), celcsoportok=VALUES(celcsoportok), modszerek=VALUES(modszerek), celok=VALUES(celok), publikus=VALUES(publikus)`,
                [
                    req.tanarId,
                    p.megjelenitett_nev.trim(),
                    p.rovid_bemutatkozas.trim(),
                    p.bemutatkozas.trim(),
                    JSON.stringify(p.tantargyak),
                    p.tapasztalat,
                    p.oradij,
                    p.forma,
                    typeof p.varos === 'string' ? p.varos.trim() : '',
                    JSON.stringify(p.celcsoportok),
                    p.modszerek.trim(),
                    JSON.stringify(p.celok),
                    p.publikus,
                ],
            );
            res.json({ data: { tanar_id: req.tanarId } });
        };
        // Elmenti a tanár adatlapját és annak láthatóságát.
        auth.put('/tanari-profil', belepes, tanar, sajatProfilMentese);
    },
};
