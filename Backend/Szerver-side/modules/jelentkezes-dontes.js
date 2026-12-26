
const db = require('../db');

async function dontes(id, muvelet, elbiralo) {
    if (
        !Number.isInteger(id) ||
        id < 1 ||
        id > 2147483647 ||
        !['approve', 'reject'].includes(muvelet) ||
        !elbiralo
    ) {
        const hiba = new Error('Érvénytelen döntés.');
        hiba.status = 400;
        throw hiba;
    }

    const kapcsolat = await db.getConnection();

    try {
        await kapcsolat.beginTransaction();

        const [[sor]] = await kapcsolat.execute(
            `SELECT j.allapot, j.tantargyak, f.nev, f.email
            FROM tanari_jelentkezes j
            JOIN fiok f ON f.id=j.fiok_id
            WHERE j.fiok_id=? FOR UPDATE`,
            [id],
        );

        if (!sor || sor.allapot !== 'pending') {
            const hiba = new Error('A függő jelentkezés nem található vagy már elbírálták.');
            hiba.status = 409;
            throw hiba;
        }

        if (muvelet === 'approve') {
            const [[{ darab }]] = await kapcsolat.execute(
                'SELECT COUNT(*) AS darab FROM jelentkezes_dokumentum WHERE fiok_id=?',
                [id],
            );

            if (darab !== 2) {
                const hiba = new Error('A jóváhagyáshoz mindkét dokumentum szükséges.');
                hiba.status = 409;
                throw hiba;
            }

            // A tantárgyak JSON-adatainak biztonságos feldolgozása.
            let tantargyak;

            try {
                tantargyak =
                    typeof sor.tantargyak === 'string'
                        ? JSON.parse(sor.tantargyak)
                        : sor.tantargyak;
            } catch {
                const hiba = new Error('A jelentkezés tantárgyai hibásak.');
                hiba.status = 409;
                throw hiba;
            }

            if (!Array.isArray(tantargyak) || !tantargyak.length) {
                const hiba = new Error('A jelentkezés tantárgyai hibásak.');
                hiba.status = 409;
                throw hiba;
            }

            const [tanar] = await kapcsolat.execute(
                'INSERT INTO tanar (nev,email,ertekeles_id) VALUES (?,?,NULL)',
                [sor.nev, sor.email],
            );

            await kapcsolat.execute(
                'INSERT INTO fiok_tanar (fiok_id,tanar_id) VALUES (?,?)',
                [id, tanar.insertId],
            );

            await kapcsolat.execute(
                `INSERT INTO regisztracios_adatok (fiok_id,szerepkor,tantargy)
                VALUES (?,'tanar',?)`,
                [id, tantargyak[0]],
            );

            for (const targy of tantargyak) {
                await kapcsolat.execute(
                    `INSERT INTO regisztracios_valasztas (fiok_id,tipus,ertek)
                    VALUES (?,'tantargy',?)`,
                    [id, targy],
                );
            }
        }

        await kapcsolat.execute(
            `UPDATE tanari_jelentkezes
            SET allapot=?, elbiralta=?, elbiralva=UTC_TIMESTAMP()
            WHERE fiok_id=?`,
            [muvelet === 'approve' ? 'approved' : 'rejected', elbiralo, id],
        );

        await kapcsolat.commit();
    } catch (hiba) {
        await kapcsolat.rollback();
        throw hiba;
    } finally {
        kapcsolat.release();
    }
}

module.exports = dontes;
