USE maganora;

CREATE TABLE IF NOT EXISTS ertesites (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    cimzett_fiok_id INT NOT NULL,
    kuldo_nev VARCHAR(100) NOT NULL,
    datum DATE NOT NULL,
    kezdete VARCHAR(20) NOT NULL,
    vege VARCHAR(20) NOT NULL,
    indok VARCHAR(1000) NOT NULL,
    letrehozva DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    olvasva DATETIME DEFAULT NULL,
    INDEX ertesites_cimzett (cimzett_fiok_id, olvasva, id),
    FOREIGN KEY (cimzett_fiok_id) REFERENCES fiok(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
