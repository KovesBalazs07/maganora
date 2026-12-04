/* Csak kijelölt helyi adatbázison futtatandó; önmagában senkinek nem ad jogot.*/
CREATE TABLE IF NOT EXISTS admin_jogosultsag (
    fiok_id INT NOT NULL PRIMARY KEY,
    megadva DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fiok_id) REFERENCES fiok(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
