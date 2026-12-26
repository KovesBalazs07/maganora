require('dotenv').config({ quiet: true });
const express = require('express');
const db = require('./db');
const auth = require('./auth');

const app = express();
app.use(express.json());
app.use('/api/auth', auth);
app.use('/api', require('./modules/tanari-profil').router);
app.use('/api', require('./modules/tanari-media').nyilvanos);

// Ellenőrzi a szerver és az adatbázis kapcsolatát.
app.get('/api/health', async (req, res) => {
    await db.execute('SELECT 1');
    res.json({ status: 'ok', database: 'ok' });
});

app.use(['/api/diak', '/api/tanar', '/api/ertekeles', '/api/idopont'], (req, res) => {
    res.status(410).json({ error: 'Ez a régi végpont nem használható.' });
});
app.use((req, res) => {
    res.status(404).json({ error: 'Nincs ilyen végpont.' });
});

app.use((hiba, req, res, next) => {
    if (hiba.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Hibás JSON.' });
    }
    if (hiba.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({ error: 'A hivatkozott rekord nem létezik.' });
    }
    if (hiba.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(409).json({ error: 'Másik rekord hivatkozik rá, ezért nem törölhető.' });
    }
    // A naplóba ne kerüljön kérés, SQL-paraméter vagy személyes adatot tartalmazó hibaüzenet.
    console.error('Szerverhiba:', {
        code: hiba.code,
        errno: hiba.errno,
        syscall: hiba.syscall,
        type: hiba.name,
    });
    res.status(500).json({ error: 'A szolgáltatás jelenleg nem érhető el. Próbáld újra később.' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => {
    console.log(`A szerver fut: http://127.0.0.1:${port}/api`);
});
