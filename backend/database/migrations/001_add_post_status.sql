USE snapblog;

ALTER TABLE posts
  ADD COLUMN status ENUM('draft', 'published') NOT NULL DEFAULT 'published' AFTER featured,
  ADD KEY idx_posts_status_created_at (status, created_at);
