-- Csak egyenként felülvizsgált korábbi tanári fiókokhoz; automatikusan senkit nem engedélyez.
CREATE TABLE IF NOT EXISTS korabbi_tanar_jogosultsag (
  fiok_id INT NOT NULL PRIMARY KEY,
  FOREIGN KEY (fiok_id) REFERENCES fiok(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
