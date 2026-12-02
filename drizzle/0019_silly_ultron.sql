ALTER TABLE `users` ADD `cnhNumber` varchar(20);--> statement-breakpoint
ALTER TABLE `users` ADD `cnhCategory` varchar(5);--> statement-breakpoint
ALTER TABLE `users` ADD `cnhExpiration` timestamp;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `fleetNumber` varchar(20);