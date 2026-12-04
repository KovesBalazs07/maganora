USE maganora;

CREATE TABLE IF NOT EXISTS beszelgetes (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    diak_fiok_id INT NOT NULL,
    tanar_fiok_id INT NOT NULL,
    letrehozva DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY beszelgetes_resztvevok (diak_fiok_id, tanar_fiok_id),
    FOREIGN KEY (diak_fiok_id) REFERENCES fiok(id) ON DELETE CASCADE,
    FOREIGN KEY (tanar_fiok_id) REFERENCES fiok(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS uzenet (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    beszelgetes_id INT NOT NULL,
    kuldo_fiok_id INT NOT NULL,
    szoveg VARCHAR(2000) NOT NULL,
    elkuldve DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX uzenet_beszelgetes (beszelgetes_id, id),
    FOREIGN KEY (beszelgetes_id) REFERENCES beszelgetes(id) ON DELETE CASCADE,
    FOREIGN KEY (kuldo_fiok_id) REFERENCES fiok(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
