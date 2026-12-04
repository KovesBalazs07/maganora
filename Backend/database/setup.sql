CREATE DATABASE IF NOT EXISTS maganora CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci;
USE maganora;

CREATE TABLE diak (
    id INT NOT NULL AUTO_INCREMENT,
    nev VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE ertekeles (
    id INT NOT NULL AUTO_INCREMENT,
    diak_id INT NOT NULL,
    pontszam INT NOT NULL,
    velemeny VARCHAR(100) NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (diak_id) REFERENCES diak(id)
) ENGINE=InnoDB;

CREATE TABLE tanar (
    id INT NOT NULL AUTO_INCREMENT,
    ertekeles_id INT NULL,
    nev VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (ertekeles_id) REFERENCES ertekeles(id)
) ENGINE=InnoDB;

CREATE TABLE idopont (
    id INT NOT NULL AUTO_INCREMENT,
    tanar_id INT NOT NULL,
    diak_id INT NULL,
    kezdete VARCHAR(100) NOT NULL,
    vege VARCHAR(100) NOT NULL,
    datum DATE NOT NULL,
    tipus VARCHAR(100) NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (tanar_id) REFERENCES tanar(id),
    FOREIGN KEY (diak_id) REFERENCES diak(id)
) ENGINE=InnoDB;