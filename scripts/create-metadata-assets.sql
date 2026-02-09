-- NaviCore Metadata Assets Table
-- 用於儲存 AI 分析後的業務元數據

CREATE TABLE IF NOT EXISTS metadata_assets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  table_name VARCHAR(255) NOT NULL COMMENT '資料表名稱',
  column_name VARCHAR(255) NOT NULL COMMENT '欄位名稱',
  business_name VARCHAR(255) COMMENT 'AI 建議的中文業務名稱',
  description TEXT COMMENT '業務描述',
  tags JSON COMMENT '資產標籤（如：PII、財務等）',
  status ENUM('PENDING', 'VERIFIED', 'EDITED') DEFAULT 'PENDING' COMMENT '驗證狀態',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '建立時間',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新時間',
  UNIQUE KEY unique_column (table_name, column_name) COMMENT '防止重複記錄'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='元數據資產表';

-- 建立索引以優化查詢效能
CREATE INDEX idx_table_name ON metadata_assets(table_name);
CREATE INDEX idx_status ON metadata_assets(status);
CREATE INDEX idx_created_at ON metadata_assets(created_at);
