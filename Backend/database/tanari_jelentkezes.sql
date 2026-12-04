-- A kiválasztott adatbázison futtatható; meglévő fiókokhoz nem nyúl.
CREATE TABLE IF NOT EXISTS tanari_jelentkezes (
    fiok_id INT NOT NULL PRIMARY KEY,
    tantargyak JSON NOT NULL,
    tapasztalat_leiras VARCHAR(1000) NOT NULL,
    allapot ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
    letrehozva DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    elbiralta VARCHAR(255) DEFAULT NULL,
    elbiralva DATETIME DEFAULT NULL,
    FOREIGN KEY (fiok_id) REFERENCES fiok(id) ON DELETE CASCADE,
    KEY jelentkezes_allapot (allapot, letrehozva)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
