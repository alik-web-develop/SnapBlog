USE snapblog;

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) NOT NULL,
  username VARCHAR(24) NOT NULL,
  display_name VARCHAR(50) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  bio VARCHAR(200) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB
  DEFAULT CHARACTER SET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS posts (
  id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  title VARCHAR(120) NOT NULL,
  excerpt VARCHAR(250) NOT NULL,
  content MEDIUMTEXT NOT NULL,
  category VARCHAR(30) NOT NULL,
  image_key VARCHAR(512) NULL,
  reading_time INT UNSIGNED NOT NULL,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  status ENUM('draft', 'published') NOT NULL DEFAULT 'published',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_posts_reading_time_positive CHECK (reading_time > 0),
  CONSTRAINT chk_posts_category CHECK (category IN (
    'Technology',
    'Design',
    'Lifestyle',
    'Culture',
    'Productivity'
  )),
  CONSTRAINT fk_posts_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  KEY idx_posts_user_id (user_id),
  KEY idx_posts_category_created_at (category, created_at),
  KEY idx_posts_status_created_at (status, created_at),
  KEY idx_posts_created_at (created_at)
) ENGINE=InnoDB
  DEFAULT CHARACTER SET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;
