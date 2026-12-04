CREATE TABLE IF NOT EXISTS jelentkezes_dokumentum (
    fiok_id INT NOT NULL,
    tipus ENUM('igazolvany', 'vegzettseg') NOT NULL,
    mime VARCHAR(32) NOT NULL,
    adat MEDIUMBLOB NOT NULL,
    PRIMARY KEY (fiok_id, tipus),
    FOREIGN KEY (fiok_id) REFERENCES tanari_jelentkezes(fiok_id) ON DELETE CASCADE
) ENGINE=InnoDB;
