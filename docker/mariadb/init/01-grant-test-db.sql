-- Grant the wordpress user permission to create and use the test database.
-- The MariaDB image only grants MYSQL_USER access to MYSQL_DATABASE by default.
GRANT ALL PRIVILEGES ON `wordpress\_test`.* TO 'wordpress'@'%';
FLUSH PRIVILEGES;