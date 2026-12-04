USE maganora;
CREATE TABLE IF NOT EXISTS tanari_profil (
 tanar_id INT NOT NULL PRIMARY KEY,
 megjelenitett_nev VARCHAR(100) NOT NULL,
 rovid_bemutatkozas VARCHAR(300) NOT NULL,
 bemutatkozas TEXT NOT NULL,
 tantargyak JSON NOT NULL,
 tapasztalat INT NOT NULL,
 oradij INT NOT NULL,
 forma ENUM('online','jelenléti','mindkettő') NOT NULL,
 varos VARCHAR(100) NOT NULL DEFAULT '',
 celcsoportok JSON NOT NULL,
 modszerek TEXT NOT NULL,
 celok JSON NOT NULL,
 publikus BOOLEAN NOT NULL DEFAULT FALSE,
 FOREIGN KEY (tanar_id) REFERENCES tanar(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;