-- MySQL dump 10.13  Distrib 8.4.3, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: maganora
-- ------------------------------------------------------
-- Server version	8.4.3

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `maganora`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `maganora` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `maganora`;

--
-- Table structure for table `admin_jogosultsag`
--

DROP TABLE IF EXISTS `admin_jogosultsag`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_jogosultsag` (
  `fiok_id` int NOT NULL,
  `megadva` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`fiok_id`),
  CONSTRAINT `admin_jogosultsag_ibfk_1` FOREIGN KEY (`fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `admin_jogosultsag`
--

LOCK TABLES `admin_jogosultsag` WRITE;
/*!40000 ALTER TABLE `admin_jogosultsag` DISABLE KEYS */;
INSERT INTO `admin_jogosultsag` VALUES (2,'2026-12-04 18:43:16');
/*!40000 ALTER TABLE `admin_jogosultsag` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `beszelgetes`
--

DROP TABLE IF EXISTS `beszelgetes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `beszelgetes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `diak_fiok_id` int NOT NULL,
  `tanar_fiok_id` int NOT NULL,
  `letrehozva` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `beszelgetes_resztvevok` (`diak_fiok_id`,`tanar_fiok_id`),
  KEY `tanar_fiok_id` (`tanar_fiok_id`),
  CONSTRAINT `beszelgetes_ibfk_1` FOREIGN KEY (`diak_fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE,
  CONSTRAINT `beszelgetes_ibfk_2` FOREIGN KEY (`tanar_fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `beszelgetes`
--

LOCK TABLES `beszelgetes` WRITE;
/*!40000 ALTER TABLE `beszelgetes` DISABLE KEYS */;
INSERT INTO `beszelgetes` VALUES (1,1,3,'2026-12-04 18:43:17');
/*!40000 ALTER TABLE `beszelgetes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `diak`
--

DROP TABLE IF EXISTS `diak`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `diak` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nev` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `diak`
--

LOCK TABLES `diak` WRITE;
/*!40000 ALTER TABLE `diak` DISABLE KEYS */;
INSERT INTO `diak` VALUES (1,'Teszt Diák','diak.teszt@example.com'),(2,'Teszt Admin','admin.teszt@example.com');
/*!40000 ALTER TABLE `diak` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ertekeles`
--

DROP TABLE IF EXISTS `ertekeles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ertekeles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `diak_id` int NOT NULL,
  `pontszam` int NOT NULL,
  `velemeny` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `diak_id` (`diak_id`),
  CONSTRAINT `ertekeles_ibfk_1` FOREIGN KEY (`diak_id`) REFERENCES `diak` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ertekeles`
--

LOCK TABLES `ertekeles` WRITE;
/*!40000 ALTER TABLE `ertekeles` DISABLE KEYS */;
/*!40000 ALTER TABLE `ertekeles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ertesites`
--

DROP TABLE IF EXISTS `ertesites`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ertesites` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cimzett_fiok_id` int NOT NULL,
  `kuldo_nev` varchar(100) NOT NULL,
  `datum` date NOT NULL,
  `kezdete` varchar(20) NOT NULL,
  `vege` varchar(20) NOT NULL,
  `indok` varchar(1000) NOT NULL,
  `letrehozva` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `olvasva` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ertesites_cimzett` (`cimzett_fiok_id`,`olvasva`,`id`),
  CONSTRAINT `ertesites_ibfk_1` FOREIGN KEY (`cimzett_fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ertesites`
--

LOCK TABLES `ertesites` WRITE;
/*!40000 ALTER TABLE `ertesites` DISABLE KEYS */;
/*!40000 ALTER TABLE `ertesites` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `fiok`
--

DROP TABLE IF EXISTS `fiok`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `fiok` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nev` varchar(100) NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `jelszo_so` binary(16) NOT NULL,
  `jelszo_lenyomat` binary(64) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `fiok_email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `fiok`
--

LOCK TABLES `fiok` WRITE;
/*!40000 ALTER TABLE `fiok` DISABLE KEYS */;
INSERT INTO `fiok` VALUES (1,'Teszt Diák','diak.teszt@example.com',0x1602A257969FDB726D43EFD5D12DBEAD,0xB59CDE50B72097AC8B4C9255FA349420CE8A26F0567B831B09C7E1E4603F08B4EB91A387305EDB9A87175E613EC720D19B7EFDAB575B55D7E2FF65ABC5D11006),(2,'Teszt Admin','admin.teszt@example.com',0xB44E511AC9DA713E9B0D8B7A7AB2BF33,0xF523BE735644F5EDFCFE4F996BF3AE0E56F88F5D032D2BC05D01EB3D4417408BC0F6E41E04D0521A4430BED51BED70AD5EFE2027030DC79601989CC2D0CC862F),(3,'Kovács Anna','anna.teszt@example.com',0xE8711811EAE70CCED9395773B79DABD2,0xDF0EFC3E580C58EA4666F4AB407F5DFF458B38637B13C27B54A510D14A5EC70AF9EB736ACFC67CB8196EED10DF166B062EFCCEBE9FBEB37C8BF07F47977F6363),(4,'Nagy Bence','bence.teszt@example.com',0x4317FC307AC74DD3ABA8068066B84BC1,0x1939C43A6E541DA31C33C38E67E14B9EC743267DF5B7CD9C8DB5DB5B15215BD2A5B1E36A104A552F86C229609A879D69BDE3982ADBC99E89FB26CF172A9FBFBE),(5,'Szabó Dóra','dora.teszt@example.com',0x950CDC2D49295C39DE8D08113EBCE395,0x18D8D3231C0E3121CE75A6973C6B8FD607A4F5337A2649C135772BA2B1446360B0E31038831DE5890F16FCA70FA1224B43A9515045935813CE4654295DF3D19E),(6,'Teszt Jelentkező','jelentkezo.teszt@example.com',0x800AB13B0D57FD88762A4FAF9DD6B295,0x78F4F7C83F56D99D4B3ACCFD78E73E008A48DF6FB82B38BF1A2EE03188DCC954EC71CC4E0730CD0134A8C7D96E2353221CBDE8736DD901C38CA3362781692E6F),(7,'Dokumentumos Teszt Tanár','dokumentum.teszt@example.com',0x37D3CC2E3AFEE2659B2249B28596745B,0xA582C6BDF7B5D9F779F42BF72210C62F5B7F221002DA10877F4608586B9109C3DBD10BAC892D3A2BC7271D3E3C3B1F882535B9FF41341A31F2AB349844D631D5),(8,'Második Teszt Tanár','masodik.teszt@example.com',0xD554E2BE847E0C1148D07108AC57AD0B,0xED702EA14DA79CC1BD1135E510D3E72552E54AB03BF25B8966E7FB3A8204D290C913146F05DEA7C744E14BDF3032D2CE322A0C7FBDB28E64529C94F8FAB7FF49);
/*!40000 ALTER TABLE `fiok` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `fiok_diak`
--

DROP TABLE IF EXISTS `fiok_diak`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `fiok_diak` (
  `fiok_id` int NOT NULL,
  `diak_id` int NOT NULL,
  PRIMARY KEY (`fiok_id`),
  UNIQUE KEY `diak_id` (`diak_id`),
  CONSTRAINT `fiok_diak_ibfk_1` FOREIGN KEY (`fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fiok_diak_ibfk_2` FOREIGN KEY (`diak_id`) REFERENCES `diak` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `fiok_diak`
--

LOCK TABLES `fiok_diak` WRITE;
/*!40000 ALTER TABLE `fiok_diak` DISABLE KEYS */;
INSERT INTO `fiok_diak` VALUES (1,1),(2,2);
/*!40000 ALTER TABLE `fiok_diak` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `fiok_tanar`
--

DROP TABLE IF EXISTS `fiok_tanar`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `fiok_tanar` (
  `fiok_id` int NOT NULL,
  `tanar_id` int NOT NULL,
  PRIMARY KEY (`fiok_id`),
  UNIQUE KEY `tanar_id` (`tanar_id`),
  CONSTRAINT `fiok_tanar_ibfk_1` FOREIGN KEY (`fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fiok_tanar_ibfk_2` FOREIGN KEY (`tanar_id`) REFERENCES `tanar` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `fiok_tanar`
--

LOCK TABLES `fiok_tanar` WRITE;
/*!40000 ALTER TABLE `fiok_tanar` DISABLE KEYS */;
INSERT INTO `fiok_tanar` VALUES (3,1),(4,2),(5,3),(7,4);
/*!40000 ALTER TABLE `fiok_tanar` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `idopont`
--

DROP TABLE IF EXISTS `idopont`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `idopont` (
  `id` int NOT NULL AUTO_INCREMENT,
  `tanar_id` int NOT NULL,
  `diak_id` int DEFAULT NULL,
  `kezdete` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci NOT NULL,
  `vege` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci NOT NULL,
  `datum` date NOT NULL,
  `tipus` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `tanar_id` (`tanar_id`),
  KEY `diak_id` (`diak_id`),
  CONSTRAINT `idopont_ibfk_1` FOREIGN KEY (`tanar_id`) REFERENCES `tanar` (`id`),
  CONSTRAINT `idopont_ibfk_2` FOREIGN KEY (`diak_id`) REFERENCES `diak` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `idopont`
--

LOCK TABLES `idopont` WRITE;
/*!40000 ALTER TABLE `idopont` DISABLE KEYS */;
INSERT INTO `idopont` VALUES (1,1,1,'16:00','17:00','2026-12-05','online'),(2,1,NULL,'16:00','17:00','2026-12-07','online'),(3,1,NULL,'16:00','17:00','2026-12-11','online'),(4,2,NULL,'16:00','17:00','2026-12-06','online'),(5,2,NULL,'16:00','17:00','2026-12-08','online'),(6,2,NULL,'16:00','17:00','2026-12-12','online'),(7,3,NULL,'16:00','17:00','2026-12-07','online'),(8,3,NULL,'16:00','17:00','2026-12-09','online'),(9,3,NULL,'16:00','17:00','2026-12-13','online');
/*!40000 ALTER TABLE `idopont` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `idopont_cel`
--

DROP TABLE IF EXISTS `idopont_cel`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `idopont_cel` (
  `idopont_id` int NOT NULL,
  `cel` varchar(100) NOT NULL,
  PRIMARY KEY (`idopont_id`,`cel`),
  CONSTRAINT `idopont_cel_ibfk_1` FOREIGN KEY (`idopont_id`) REFERENCES `idopont_reszletek` (`idopont_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `idopont_cel`
--

LOCK TABLES `idopont_cel` WRITE;
/*!40000 ALTER TABLE `idopont_cel` DISABLE KEYS */;
INSERT INTO `idopont_cel` VALUES (1,'erettsegi'),(2,'erettsegi'),(3,'erettsegi'),(4,'erettsegi'),(5,'erettsegi'),(6,'erettsegi'),(7,'erettsegi'),(8,'erettsegi'),(9,'erettsegi');
/*!40000 ALTER TABLE `idopont_cel` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `idopont_reszletek`
--

DROP TABLE IF EXISTS `idopont_reszletek`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `idopont_reszletek` (
  `idopont_id` int NOT NULL,
  `tantargy` varchar(100) NOT NULL,
  PRIMARY KEY (`idopont_id`),
  CONSTRAINT `idopont_reszletek_ibfk_1` FOREIGN KEY (`idopont_id`) REFERENCES `idopont` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `idopont_reszletek`
--

LOCK TABLES `idopont_reszletek` WRITE;
/*!40000 ALTER TABLE `idopont_reszletek` DISABLE KEYS */;
INSERT INTO `idopont_reszletek` VALUES (1,'matematika'),(2,'matematika'),(3,'matematika'),(4,'angol'),(5,'angol'),(6,'angol'),(7,'informatika'),(8,'informatika'),(9,'informatika');
/*!40000 ALTER TABLE `idopont_reszletek` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `jelentkezes_dokumentum`
--

DROP TABLE IF EXISTS `jelentkezes_dokumentum`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jelentkezes_dokumentum` (
  `fiok_id` int NOT NULL,
  `tipus` enum('igazolvany','vegzettseg') COLLATE utf8mb4_hungarian_ci NOT NULL,
  `mime` varchar(32) COLLATE utf8mb4_hungarian_ci NOT NULL,
  `adat` mediumblob NOT NULL,
  PRIMARY KEY (`fiok_id`,`tipus`),
  CONSTRAINT `jelentkezes_dokumentum_ibfk_1` FOREIGN KEY (`fiok_id`) REFERENCES `tanari_jelentkezes` (`fiok_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `jelentkezes_dokumentum`
--

LOCK TABLES `jelentkezes_dokumentum` WRITE;
/*!40000 ALTER TABLE `jelentkezes_dokumentum` DISABLE KEYS */;
INSERT INTO `jelentkezes_dokumentum` VALUES (7,'igazolvany','image/png',0x89504E470D0A1A0A0000000D4948445200000001000000010804000000B51C0C020000000B4944415478DA63FCFF1F0003030200EF9A2FE40000000049454E44AE426082),(7,'vegzettseg','image/png',0x89504E470D0A1A0A0000000D4948445200000001000000010804000000B51C0C020000000B4944415478DA63FCFF1F0003030200EF9A2FE40000000049454E44AE426082),(8,'igazolvany','image/png',0x89504E470D0A1A0A0000000D4948445200000001000000010804000000B51C0C020000000B4944415478DA63FCFF1F0003030200EF9A2FE40000000049454E44AE426082),(8,'vegzettseg','image/png',0x89504E470D0A1A0A0000000D4948445200000001000000010804000000B51C0C020000000B4944415478DA63FCFF1F0003030200EF9A2FE40000000049454E44AE426082);
/*!40000 ALTER TABLE `jelentkezes_dokumentum` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `korabbi_tanar_jogosultsag`
--

DROP TABLE IF EXISTS `korabbi_tanar_jogosultsag`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `korabbi_tanar_jogosultsag` (
  `fiok_id` int NOT NULL,
  PRIMARY KEY (`fiok_id`),
  CONSTRAINT `korabbi_tanar_jogosultsag_ibfk_1` FOREIGN KEY (`fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `korabbi_tanar_jogosultsag`
--

LOCK TABLES `korabbi_tanar_jogosultsag` WRITE;
/*!40000 ALTER TABLE `korabbi_tanar_jogosultsag` DISABLE KEYS */;
/*!40000 ALTER TABLE `korabbi_tanar_jogosultsag` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `regisztracios_adatok`
--

DROP TABLE IF EXISTS `regisztracios_adatok`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `regisztracios_adatok` (
  `fiok_id` int NOT NULL,
  `szerepkor` enum('diak','tanar') NOT NULL,
  `tantargy` varchar(100) NOT NULL,
  `tanulasi_cel` varchar(100) DEFAULT NULL,
  `vegzettseg` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`fiok_id`),
  CONSTRAINT `regisztracios_adatok_ibfk_1` FOREIGN KEY (`fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `regisztracios_adatok`
--

LOCK TABLES `regisztracios_adatok` WRITE;
/*!40000 ALTER TABLE `regisztracios_adatok` DISABLE KEYS */;
INSERT INTO `regisztracios_adatok` VALUES (1,'diak','matematika','erettsegi',NULL),(2,'diak','egyeb','egyeb',NULL),(3,'tanar','matematika',NULL,NULL),(4,'tanar','angol',NULL,NULL),(5,'tanar','informatika',NULL,NULL),(7,'tanar','matematika',NULL,NULL);
/*!40000 ALTER TABLE `regisztracios_adatok` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `regisztracios_valasztas`
--

DROP TABLE IF EXISTS `regisztracios_valasztas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `regisztracios_valasztas` (
  `fiok_id` int NOT NULL,
  `tipus` enum('tantargy','tanulasi_cel','vegzettseg') NOT NULL,
  `ertek` varchar(100) NOT NULL,
  PRIMARY KEY (`fiok_id`,`tipus`,`ertek`),
  CONSTRAINT `regisztracios_valasztas_ibfk_1` FOREIGN KEY (`fiok_id`) REFERENCES `regisztracios_adatok` (`fiok_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `regisztracios_valasztas`
--

LOCK TABLES `regisztracios_valasztas` WRITE;
/*!40000 ALTER TABLE `regisztracios_valasztas` DISABLE KEYS */;
INSERT INTO `regisztracios_valasztas` VALUES (1,'tantargy','angol'),(1,'tantargy','matematika'),(1,'tanulasi_cel','erettsegi'),(2,'tantargy','egyeb'),(2,'tanulasi_cel','egyeb'),(3,'tantargy','matematika'),(4,'tantargy','angol'),(5,'tantargy','informatika'),(7,'tantargy','matematika');
/*!40000 ALTER TABLE `regisztracios_valasztas` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tanar`
--

DROP TABLE IF EXISTS `tanar`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tanar` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ertekeles_id` int DEFAULT NULL,
  `nev` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_hungarian_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `ertekeles_id` (`ertekeles_id`),
  CONSTRAINT `tanar_ibfk_1` FOREIGN KEY (`ertekeles_id`) REFERENCES `ertekeles` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tanar`
--

LOCK TABLES `tanar` WRITE;
/*!40000 ALTER TABLE `tanar` DISABLE KEYS */;
INSERT INTO `tanar` VALUES (1,NULL,'Kovács Anna','anna.teszt@example.com'),(2,NULL,'Nagy Bence','bence.teszt@example.com'),(3,NULL,'Szabó Dóra','dora.teszt@example.com'),(4,NULL,'Dokumentumos Teszt Tanár','dokumentum.teszt@example.com');
/*!40000 ALTER TABLE `tanar` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tanari_jelentkezes`
--

DROP TABLE IF EXISTS `tanari_jelentkezes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tanari_jelentkezes` (
  `fiok_id` int NOT NULL,
  `tantargyak` json NOT NULL,
  `tapasztalat_leiras` varchar(1000) NOT NULL,
  `allapot` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `letrehozva` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `elbiralta` varchar(255) DEFAULT NULL,
  `elbiralva` datetime DEFAULT NULL,
  PRIMARY KEY (`fiok_id`),
  KEY `jelentkezes_allapot` (`allapot`,`letrehozva`),
  CONSTRAINT `tanari_jelentkezes_ibfk_1` FOREIGN KEY (`fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tanari_jelentkezes`
--

LOCK TABLES `tanari_jelentkezes` WRITE;
/*!40000 ALTER TABLE `tanari_jelentkezes` DISABLE KEYS */;
INSERT INTO `tanari_jelentkezes` VALUES (3,'[\"matematika\"]','Több éve segítek diákoknak a felkészülésben.','approved','2026-12-04 18:43:16','operator:kindm@Kind_Pc','2026-12-04 17:43:16'),(4,'[\"angol\"]','Több éve segítek diákoknak a felkészülésben.','approved','2026-12-04 18:43:16','operator:kindm@Kind_Pc','2026-12-04 17:43:16'),(5,'[\"informatika\"]','Több éve segítek diákoknak a felkészülésben.','approved','2026-12-04 18:43:17','operator:kindm@Kind_Pc','2026-12-04 17:43:17'),(6,'[\"fizika\"]','Fizika korrepetálással foglalkozom.','rejected','2026-12-04 18:43:17','fiok:2','2026-12-04 17:57:34'),(7,'[\"matematika\"]','Kitalált jelentkezés a dokumentumok és az adminisztrátori elbírálás kipróbálásához.','approved','2026-12-04 18:58:08','fiok:2','2026-12-04 17:58:57'),(8,'[\"angol\"]','Kitalált angoltanári jelentkezés az adminisztrátori felület kipróbálásához.','pending','2026-12-04 18:59:27',NULL,NULL);
/*!40000 ALTER TABLE `tanari_jelentkezes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tanari_media`
--

DROP TABLE IF EXISTS `tanari_media`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tanari_media` (
  `id` int NOT NULL AUTO_INCREMENT,
  `tanar_id` int NOT NULL,
  `tipus` enum('profilkep','video','oklevel') NOT NULL,
  `fajlnev` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `mime` varchar(30) NOT NULL,
  `meret` bigint unsigned NOT NULL,
  `cim` varchar(150) NOT NULL DEFAULT '',
  `leiras` varchar(500) NOT NULL DEFAULT '',
  `sorrend` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `fajlnev` (`fajlnev`),
  KEY `tanari_media_tanar` (`tanar_id`,`tipus`,`sorrend`,`id`),
  CONSTRAINT `tanari_media_ibfk_1` FOREIGN KEY (`tanar_id`) REFERENCES `tanar` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tanari_media`
--

LOCK TABLES `tanari_media` WRITE;
/*!40000 ALTER TABLE `tanari_media` DISABLE KEYS */;
/*!40000 ALTER TABLE `tanari_media` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tanari_profil`
--

DROP TABLE IF EXISTS `tanari_profil`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tanari_profil` (
  `tanar_id` int NOT NULL,
  `megjelenitett_nev` varchar(100) NOT NULL,
  `rovid_bemutatkozas` varchar(300) NOT NULL,
  `bemutatkozas` text NOT NULL,
  `tantargyak` json NOT NULL,
  `tapasztalat` int NOT NULL,
  `oradij` int NOT NULL,
  `forma` enum('online','jelenléti','mindkettő') NOT NULL,
  `varos` varchar(100) NOT NULL DEFAULT '',
  `celcsoportok` json NOT NULL,
  `modszerek` text NOT NULL,
  `celok` json NOT NULL,
  `publikus` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`tanar_id`),
  CONSTRAINT `tanari_profil_ibfk_1` FOREIGN KEY (`tanar_id`) REFERENCES `tanar` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tanari_profil`
--

LOCK TABLES `tanari_profil` WRITE;
/*!40000 ALTER TABLE `tanari_profil` DISABLE KEYS */;
INSERT INTO `tanari_profil` VALUES (1,'Kovács Anna','Matematika korrepetálás középiskolásoknak.','Az órákat a tanuló céljaihoz és tudásszintjéhez igazítom.','[\"matematika\"]',4,6000,'online','','[\"kozepiskolas\", \"felnott\"]','Közös gyakorlás és személyre szabott feladatok.','[\"erettsegi\", \"felzarkoztatas\"]',1),(2,'Nagy Bence','Angol nyelvgyakorlás és érettségi felkészítés.','Az órákat a tanuló céljaihoz és tudásszintjéhez igazítom.','[\"angol\"]',5,5500,'online','','[\"kozepiskolas\", \"felnott\"]','Közös gyakorlás és személyre szabott feladatok.','[\"erettsegi\", \"felzarkoztatas\"]',1),(3,'Szabó Dóra','Programozási alapok érthetően, gyakorlati feladatokkal.','Az órákat a tanuló céljaihoz és tudásszintjéhez igazítom.','[\"informatika\"]',6,6500,'online','','[\"kozepiskolas\", \"felnott\"]','Közös gyakorlás és személyre szabott feladatok.','[\"erettsegi\", \"felzarkoztatas\"]',1);
/*!40000 ALTER TABLE `tanari_profil` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `uzenet`
--

DROP TABLE IF EXISTS `uzenet`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `uzenet` (
  `id` int NOT NULL AUTO_INCREMENT,
  `beszelgetes_id` int NOT NULL,
  `kuldo_fiok_id` int NOT NULL,
  `szoveg` varchar(2000) NOT NULL,
  `elkuldve` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `uzenet_beszelgetes` (`beszelgetes_id`,`id`),
  KEY `kuldo_fiok_id` (`kuldo_fiok_id`),
  CONSTRAINT `uzenet_ibfk_1` FOREIGN KEY (`beszelgetes_id`) REFERENCES `beszelgetes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `uzenet_ibfk_2` FOREIGN KEY (`kuldo_fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `uzenet`
--

LOCK TABLES `uzenet` WRITE;
/*!40000 ALTER TABLE `uzenet` DISABLE KEYS */;
INSERT INTO `uzenet` VALUES (1,1,1,'Szia! Szeretnék segítséget kérni az érettségi felkészüléshez.','2026-12-04 18:43:17'),(2,1,3,'Szia! Örömmel segítek, találkozunk az órán.','2026-12-04 18:43:17');
/*!40000 ALTER TABLE `uzenet` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-04 19:24:41
-- MySQL dump 10.13  Distrib 8.4.3, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: maganora
-- ------------------------------------------------------
-- Server version	8.4.3

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `munkamenet`
--

DROP TABLE IF EXISTS `munkamenet`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `munkamenet` (
  `token_lenyomat` binary(32) NOT NULL,
  `fiok_id` int NOT NULL,
  `lejarat` datetime NOT NULL,
  PRIMARY KEY (`token_lenyomat`),
  KEY `munkamenet_lejarat` (`lejarat`),
  KEY `fiok_id` (`fiok_id`),
  CONSTRAINT `munkamenet_ibfk_1` FOREIGN KEY (`fiok_id`) REFERENCES `fiok` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-04 19:24:41
