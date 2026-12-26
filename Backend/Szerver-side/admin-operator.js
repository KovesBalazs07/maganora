require('dotenv').config({ quiet: true });
async function main() {
    if (
        process.env.MENTORA_LOCAL_REVIEW !== '1' ||
        process.env.NODE_ENV === 'production' ||
        !['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST || '') ||
        !process.env.DB_NAME
    )
        throw new Error('Csak kifejezetten engedélyezett helyi fejlesztői adatbázison használható.');
    const [action, id, ...extra] = process.argv.slice(2);
    if (action !== 'grant' || extra.length || !/^[1-9]\d{0,9}$/.test(id || '') || Number(id) > 2147483647)
        throw new Error('Használat: node admin-operator.js grant <létező fiókazonosító>');
    const db = require('./db');
    try {
        const [result] = await db.execute(
            'INSERT INTO admin_jogosultsag (fiok_id) SELECT id FROM fiok WHERE id=?',
            [Number(id)],
        );
        if (!result.affectedRows) throw new Error('A kiválasztott fiók nem létezik.');
        console.log('Adminisztrátori jogosultság megadva.');
    } finally {
        await db.end();
    }
}
main().catch((e) => {
    console.error('A művelet nem sikerült:', e.message);
    process.exitCode = 1;
});
