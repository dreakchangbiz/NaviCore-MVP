-- 1. Lineage Requests
CREATE TABLE IF NOT EXISTS lineage_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL COMMENT '需求標題',
  description TEXT COMMENT '需求描述',
  conditions TEXT COMMENT '數據抽樣條件 (WHERE clause)',
  data_source_id VARCHAR(255) COMMENT '關聯的數據源 ID',
  requested_by VARCHAR(100) DEFAULT 'Business User',
  assigned_to VARCHAR(100),
  status ENUM('OPEN','IN_PROGRESS','PENDING_ACCEPTANCE','ACCEPTED','REJECTED') DEFAULT 'OPEN',
  reject_reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Lineage Edges
CREATE TABLE IF NOT EXISTS lineage_edges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT,
  source_table VARCHAR(150) NOT NULL,
  source_column VARCHAR(150) NOT NULL,
  target_table VARCHAR(150) NOT NULL,
  target_column VARCHAR(150) NOT NULL,
  relation_type ENUM('FK','AI_INFERRED','MANUAL') DEFAULT 'MANUAL',
  status ENUM('DRAFT','SUBMITTED','ACCEPTED','REJECTED') DEFAULT 'DRAFT',
  confidence ENUM('HIGH','MEDIUM','LOW') DEFAULT 'HIGH',
  description TEXT COMMENT 'IT 撰寫的業務描述',
  created_method ENUM('MANUAL','AI_SCAN','HYBRID') DEFAULT 'MANUAL',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (request_id) REFERENCES lineage_requests(id) ON DELETE SET NULL,
  UNIQUE KEY uk_edge (source_table, source_column, target_table, target_column, request_id)
);

-- 3. Lineage Nodes (Virtual)
CREATE TABLE IF NOT EXISTS lineage_nodes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT,
  node_name VARCHAR(255) NOT NULL COMMENT '報表/View 名稱',
  node_type ENUM('TABLE','REPORT','VIEW','DASHBOARD') DEFAULT 'TABLE',
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (request_id) REFERENCES lineage_requests(id) ON DELETE SET NULL
);

-- 4. Lineage Evidence
CREATE TABLE IF NOT EXISTS lineage_evidence (
  id INT AUTO_INCREMENT PRIMARY KEY,
  edge_id INT NOT NULL,
  sample_data JSON COMMENT '抽樣數據快照',
  query_used TEXT COMMENT '產生佐證的 SQL',
  match_count INT COMMENT '匹配筆數',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (edge_id) REFERENCES lineage_edges(id) ON DELETE CASCADE
);
