-- CreateTable
CREATE TABLE `Mall` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `location` TEXT NULL,
    `timezone` VARCHAR(191) NOT NULL DEFAULT 'Africa/Johannesburg',
    `defaultDuration` INTEGER NOT NULL DEFAULT 10,
    `transition` VARCHAR(191) NOT NULL DEFAULT 'random',
    `transitionSpeed` INTEGER NOT NULL DEFAULT 900,
    `muted` BOOLEAN NOT NULL DEFAULT true,
    `showClock` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Banner` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL DEFAULT 'image',
    `url` TEXT NOT NULL,
    `thumbUrl` MEDIUMTEXT NULL,
    `sizeBytes` INTEGER NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Playlist` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `mallId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL DEFAULT 'Main Playlist',
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Playlist_mallId_key`(`mallId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PlaylistItem` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `playlistId` INTEGER NOT NULL,
    `bannerId` INTEGER NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `durationOverride` INTEGER NULL,
    `transitionOverride` VARCHAR(191) NULL,

    INDEX `PlaylistItem_playlistId_position_idx`(`playlistId`, `position`),
    UNIQUE INDEX `PlaylistItem_playlistId_bannerId_key`(`playlistId`, `bannerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Device` (
    `id` VARCHAR(191) NOT NULL,
    `pairingCode` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL DEFAULT 'New Screen',
    `model` TEXT NULL,
    `resolution` TEXT NULL,
    `userAgent` TEXT NULL,
    `orientation` VARCHAR(191) NOT NULL DEFAULT 'auto',
    `mallId` INTEGER NULL,
    `lastSeenAt` DATETIME(3) NULL,
    `currentBanner` TEXT NULL,
    `command` VARCHAR(191) NOT NULL DEFAULT 'none',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Device_pairingCode_key`(`pairingCode`),
    INDEX `Device_mallId_idx`(`mallId`),
    INDEX `Device_lastSeenAt_idx`(`lastSeenAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Setting` (
    `key` VARCHAR(191) NOT NULL,
    `value` MEDIUMTEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Playlist` ADD CONSTRAINT `Playlist_mallId_fkey` FOREIGN KEY (`mallId`) REFERENCES `Mall`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PlaylistItem` ADD CONSTRAINT `PlaylistItem_playlistId_fkey` FOREIGN KEY (`playlistId`) REFERENCES `Playlist`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PlaylistItem` ADD CONSTRAINT `PlaylistItem_bannerId_fkey` FOREIGN KEY (`bannerId`) REFERENCES `Banner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Device` ADD CONSTRAINT `Device_mallId_fkey` FOREIGN KEY (`mallId`) REFERENCES `Mall`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

