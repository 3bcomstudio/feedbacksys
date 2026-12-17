-- ─────────────────────────────────────────────────────────────
-- กล่องรับฟัง : โครงสร้างฐานข้อมูล (MySQL 5.7+ / MariaDB 10.3+)
--
-- ความเป็นส่วนตัว: ไม่มีคอลัมน์ใดเก็บ ชื่อผู้ส่ง, LINE userId ของผู้ส่ง,
-- IP, User-Agent, รหัสติดตาม หรือเวลาส่งแบบละเอียด (เก็บแค่ต้นชั่วโมง)
--
-- ถ้าใช้ฐานข้อมูลที่มีอยู่แล้ว (เช่นบนโฮสติ้ง) ให้ลบ 2 บรรทัดถัดไปออก
-- ─────────────────────────────────────────────────────────────
CREATE DATABASE IF NOT EXISTS anon_feedback CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE anon_feedback;

CREATE TABLE IF NOT EXISTS feedback (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  type          VARCHAR(30)  NOT NULL,
  message       TEXT         NOT NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'new',
  note          TEXT         NULL COMMENT 'บันทึกการดำเนินการ (เห็นเฉพาะผู้บังคับบัญชา)',
  noted_at      DATETIME     NULL,
  created_hour  DATETIME     NOT NULL COMMENT 'ปัดเป็นต้นชั่วโมง เพื่อไม่ให้ใช้เวลาระบุตัวผู้ส่ง',
  updated_at    DATETIME     NULL,
  notified      TINYINT(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_status (status),
  KEY idx_notified (notified)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admins (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username        VARCHAR(40)  NOT NULL,
  display_name    VARCHAR(100) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  failed_attempts INT          NOT NULL DEFAULT 0,
  locked_until    DATETIME     NULL,
  last_login      DATETIME     NULL,
  created_at      DATETIME     NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ประวัติการดำเนินการของ "ผู้บังคับบัญชา" (ไม่ใช่ของผู้ส่ง)
CREATE TABLE IF NOT EXISTS feedback_events (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  feedback_id INT UNSIGNED NOT NULL,
  event       VARCHAR(20)  NOT NULL,
  admin_id    INT UNSIGNED NULL,
  created_at  DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY idx_feedback (feedback_id),
  CONSTRAINT fk_event_feedback FOREIGN KEY (feedback_id) REFERENCES feedback (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ผู้รับแจ้งเตือน LINE (ผู้บังคับบัญชา / กลุ่มผู้บังคับบัญชา)
CREATE TABLE IF NOT EXISTS line_recipients (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  line_id    VARCHAR(64)  NOT NULL,
  kind       VARCHAR(10)  NOT NULL COMMENT 'user | group | room',
  label      VARCHAR(150) NULL,
  created_at DATETIME     NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_line_id (line_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ตัวนับรวมทั้งระบบรายชั่วโมง กันสแปม (ไม่ผูกกับผู้ใช้ ไม่ใช้ IP)
CREATE TABLE IF NOT EXISTS rate_buckets (
  bucket  VARCHAR(20)  NOT NULL,
  hour_at DATETIME     NOT NULL,
  hits    INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, hour_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
