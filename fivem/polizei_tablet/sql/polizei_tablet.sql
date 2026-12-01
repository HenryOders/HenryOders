-- Polizei-Tablet: eigene Tabellen (Spielerdaten kommen aus den ESX-Tabellen users, owned_vehicles, user_licenses, job_grades)
-- Wird beim Start automatisch eingespielt (Config.Datenbank.TabellenAnlegen), kann aber auch von Hand importiert werden

CREATE TABLE IF NOT EXISTS `mdt_personen` (
    `identifier` VARCHAR(60) NOT NULL,
    `notizen` TEXT NULL,
    `telefon` VARCHAR(30) NULL,
    `foto` VARCHAR(255) NULL,
    `gefaehrlich` TINYINT(1) NOT NULL DEFAULT 0,
    `geaendert` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `mdt_fahrzeuge` (
    `kennzeichen` VARCHAR(12) NOT NULL,
    `notizen` TEXT NULL,
    `gestohlen` TINYINT(1) NOT NULL DEFAULT 0,
    `geaendert` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`kennzeichen`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `mdt_vorstrafen` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `identifier` VARCHAR(60) NOT NULL,
    `delikte` TEXT NOT NULL,
    `geld` INT NOT NULL DEFAULT 0,
    `haft` INT NOT NULL DEFAULT 0,
    `notiz` TEXT NULL,
    `beamter` VARCHAR(100) NOT NULL,
    `datum` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `identifier` (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `mdt_haftbefehle` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `identifier` VARCHAR(60) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `grund` TEXT NOT NULL,
    `delikte` TEXT NULL,
    `beamter` VARCHAR(100) NOT NULL,
    `aktiv` TINYINT(1) NOT NULL DEFAULT 1,
    `datum` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `identifier` (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `mdt_fahndungen` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `art` VARCHAR(10) NOT NULL,
    `titel` VARCHAR(100) NOT NULL,
    `beschreibung` TEXT NULL,
    `kennzeichen` VARCHAR(12) NULL,
    `identifier` VARCHAR(60) NULL,
    `beamter` VARCHAR(100) NOT NULL,
    `aktiv` TINYINT(1) NOT NULL DEFAULT 1,
    `datum` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `mdt_berichte` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `titel` VARCHAR(120) NOT NULL,
    `art` VARCHAR(40) NOT NULL,
    `inhalt` TEXT NOT NULL,
    `beteiligte` TEXT NULL,
    `beamter` VARCHAR(100) NOT NULL,
    `datum` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `mdt_rufnamen` (
    `identifier` VARCHAR(60) NOT NULL,
    `rufname` VARCHAR(20) NOT NULL,
    PRIMARY KEY (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `mdt_dienstzeiten` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `identifier` VARCHAR(60) NOT NULL,
    `job` VARCHAR(50) NOT NULL,
    `beginn` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `letzte` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `ende` DATETIME NULL,
    `sekunden` INT NOT NULL DEFAULT 0,
    PRIMARY KEY (`id`),
    KEY `identifier` (`identifier`),
    KEY `job_beginn` (`job`, `beginn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `mdt_personal_log` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `identifier` VARCHAR(60) NOT NULL,
    `job` VARCHAR(50) NOT NULL,
    `art` VARCHAR(20) NOT NULL,
    `text` VARCHAR(255) NOT NULL,
    `von` VARCHAR(100) NOT NULL,
    `datum` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `identifier` (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `mdt_ansagen` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `titel` VARCHAR(100) NOT NULL,
    `text` TEXT NOT NULL,
    `wichtig` TINYINT(1) NOT NULL DEFAULT 0,
    `autor` VARCHAR(100) NOT NULL,
    `datum` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
