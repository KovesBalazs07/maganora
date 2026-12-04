USE maganora;

CREATE TABLE IF NOT EXISTS idopont_reszletek (
    idopont_id INT NOT NULL PRIMARY KEY,
    tantargy VARCHAR(100) NOT NULL,
    FOREIGN KEY (idopont_id) REFERENCES idopont(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS idopont_cel (
    idopont_id INT NOT NULL,
    cel VARCHAR(100) NOT NULL,
    PRIMARY KEY (idopont_id, cel),
    FOREIGN KEY (idopont_id) REFERENCES idopont_reszletek(idopont_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;