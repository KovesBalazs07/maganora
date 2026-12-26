// Helyi kezelőparancs, használatát a rendszer- és adatbázis-jogosultságok védik.
require('dotenv').config({ quiet: true });
const os = require('node:os');

async function main() {
    if (
        process.env.MENTORA_LOCAL_REVIEW !== '1' ||
        process.env.NODE_ENV === 'production' ||
        !['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST || '') ||
        !process.env.DB_NAME
    ) {
        throw new Error('Csak kifejezetten engedélyezett helyi fejlesztői adatbázison használható.');
    }
    const [muvelet, nyersId, ...maradek] = process.argv.slice(2);
    if (
        maradek.length ||
        !['list', 'approve', 'reject'].includes(muvelet) ||
        (muvelet === 'list'
            ? nyersId !== undefined
            : !/^[1-9]\d{0,9}$/.test(nyersId || '') || Number(nyersId) > 2147483647)
    ) {
        throw new Error(
            'Használat: node jelentkezes-operator.js list | approve <fiókazonosító> | reject <fiókazonosító>',
        );
    }
    const db = require('./db');
    try {
        if (muvelet === 'list') {
            const [rows] = await db.execute(
                `SELECT j.fiok_id, f.nev, f.email, j.tantargyak, j.tapasztalat_leiras, j.letrehozva
            FROM tanari_jelentkezes j
            JOIN fiok f ON f.id=j.fiok_id
            WHERE j.allapot='pending'
            ORDER BY j.letrehozva, j.fiok_id`,
            );
            console.log(JSON.stringify(rows, null, 2));
            return;
        }
        const operator = `operator:${os.userInfo().username}@${os.hostname()}`.slice(0, 255);
        await require('./modules/jelentkezes-dontes')(Number(nyersId), muvelet, operator);
        console.log(muvelet === 'approve' ? 'Jelentkezés jóváhagyva.' : 'Jelentkezés elutasítva.');
    } finally {
        await db.end();
    }
}
main().catch((hiba) => {
    console.error('Sikertelen elbírálás:', hiba.message);
    process.exitCode = 1;
});
