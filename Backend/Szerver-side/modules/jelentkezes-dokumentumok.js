const multer = require('multer');

const dokumentumFeltoltes = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 2, fields: 12 },
}).fields([
    { name: 'igazolvany', maxCount: 1 },
    { name: 'vegzettseg', maxCount: 1 },
]);

function beolvasDokumentumokat(files) {
    return ['igazolvany', 'vegzettseg'].map((tipus) => {
        const adat = files?.[tipus]?.[0]?.buffer;
        let mime = null;
        if (adat?.subarray(0, 5).toString() === '%PDF-') {
            mime = 'application/pdf';
        } else if (adat?.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
            mime = 'image/png';
        } else if (adat?.[0] === 255 && adat?.[1] === 216 && adat?.[2] === 255) {
            mime = 'image/jpeg';
        }
        return { tipus, mime, adat };
    });
}

const regisztracioFeltoltes = (req, res, next) => {
    if (!req.is('multipart/form-data')) return next();
    dokumentumFeltoltes(req, res, (err) => {
        if (err)
            return res
                .status(400)
                .json({ error: 'A fájl feltöltése sikertelen. Fájlonként legfeljebb 5 MB engedélyezett.' });
        if (!req.body || typeof req.body !== 'object') {
            return res.status(400).json({ error: 'Hibás regisztrációs adatok.' });
        }        
        try {
            req.body.tantargy = JSON.parse(req.body.tantargy);
        } catch {
            return res.status(400).json({ error: 'Hibás tantárgyak.' });
        }
        next();
    });
};

module.exports = {
    beolvasDokumentumokat,
    regisztracioFeltoltes,
};
