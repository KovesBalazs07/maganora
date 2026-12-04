USE maganora;
CREATE TABLE IF NOT EXISTS tanari_media (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 tanar_id INT NOT NULL,
 tipus ENUM('profilkep','video','oklevel') NOT NULL,
 fajlnev CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
 mime VARCHAR(30) NOT NULL,
 meret BIGINT UNSIGNED NOT NULL,
 cim VARCHAR(150) NOT NULL DEFAULT '',
 leiras VARCHAR(500) NOT NULL DEFAULT '',
 sorrend INT NOT NULL DEFAULT 0,
 INDEX tanari_media_tanar (tanar_id, tipus, sorrend, id),
 FOREIGN KEY (tanar_id) REFERENCES tanar(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;