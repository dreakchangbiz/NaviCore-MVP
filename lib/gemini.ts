import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Initialize Gemini API
const apiKey = process.env.GEMINI_API_KEY;
const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp';

if (!apiKey || apiKey === 'YOUR_API_KEY_HERE') {
    console.warn(
        '⚠️  Gemini API Key 未設定！請在 .env 文件中設定 GEMINI_API_KEY'
    );
}

const genAI = apiKey && apiKey !== 'YOUR_API_KEY_HERE'
    ? new GoogleGenerativeAI(apiKey)
    : null;

function logAIInteraction(model: string, action: string, prompt: string, response: string) {
    try {
        // Attempt to write to parent logs directory (standard project structure)
        let logDir = path.join(process.cwd(), '..', 'logs');

        // If parent logs dir doesn't exist, fallback to local logs
        if (!fs.existsSync(logDir)) {
            logDir = path.join(process.cwd(), 'logs');
            if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
        }

        const logFile = path.join(logDir, 'ai_audit.md');
        const timestamp = new Date().toISOString();
        const entry = `
## [${timestamp}] Action: ${action}
**Model:** ${model}

### Prompt
\`\`\`text
${prompt}
\`\`\`

### Response
\`\`\`json
${response}
\`\`\`
---
`;
        fs.appendFileSync(logFile, entry, 'utf8');
    } catch (e) {
        console.error('Failed to log AI interaction:', e);
    }
}

// TypeScript interfaces
export interface ColumnAnalysisInput {
    tableName: string;
    columnName: string;
    dataType: string;
    samples: any[];
}

export interface AIAnalysisResult {
    businessName: string;
    description: string;
    tags: string[];
}

/**
 * Analyze a database column using Gemini AI
 * @param input Column metadata and sample data
 * @returns AI-generated business metadata
 */
export async function analyzeColumn(
    input: ColumnAnalysisInput
): Promise<AIAnalysisResult> {
    // Check if API is initialized
    if (!genAI) {
        throw new Error(
            'Gemini API 未初始化。請確認 GEMINI_API_KEY 已在 .env 中正確設定。'
        );
    }

    const { tableName, columnName, dataType, samples } = input;

    // Build the prompt
    const prompt = `你是一個資深的數據治理專家。請根據以下資訊分析欄位的業務語意：

表名：${tableName}
欄位名：${columnName}
數據類型：${dataType}
樣本數據：${JSON.stringify(samples, null, 2)}

請嚴格返回以下 JSON 格式（不要包含任何其他文字或 markdown 標記）：
{
  "businessName": "中文業務名稱",
  "description": "詳細的業務描述（一到兩句話）",
  "tags": ["標籤1", "標籤2"]
}

可用標籤類別示例：
- PII（個人識別資訊）
- 財務
- 用戶資訊
- 地理位置
- 時間戳記
- 業務指標
- 主鍵
- 外鍵

請確保：
1. businessName 是簡潔的中文名稱
2. description 是清晰的業務解釋
3. tags 最多3個，最相關的標籤
4. 只返回 JSON，不要其他內容`;

    try {
        const model = genAI.getGenerativeModel({ model: modelName });

        // Set timeout
        const timeout = parseInt(process.env.AI_ANALYSIS_TIMEOUT || '30000');
        const timeoutPromise = new Promise<never>((_, reject) => {
            setTimeout(() => reject(new Error('AI 分析超時')), timeout);
        });

        // Generate content with timeout
        const resultPromise = model.generateContent(prompt);
        const result = await Promise.race([resultPromise, timeoutPromise]);

        const response = result.response;
        const text = response.text();

        // Parse JSON response
        // Remove potential markdown code blocks
        let jsonText = text.trim();
        if (jsonText.startsWith('```json')) {
            jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
        } else if (jsonText.startsWith('```')) {
            jsonText = jsonText.replace(/```\n?/g, '');
        }

        const analysis: AIAnalysisResult = JSON.parse(jsonText);

        // Validate response structure
        if (!analysis.businessName || !analysis.description || !Array.isArray(analysis.tags)) {
            throw new Error('AI 返回的格式不正確');
        }

        // Log the successful interaction
        logAIInteraction(modelName, 'Analyze Column', prompt, jsonText);

        return analysis;
    } catch (error) {
        console.error('Gemini AI 分析失敗:', error);

        if (error instanceof Error) {
            if (error.message.includes('API_KEY_INVALID')) {
                throw new Error('Gemini API Key 無效，請檢查您的 API 金鑰');
            }
            if (error.message.includes('quota')) {
                throw new Error('API 配額已用盡，請稍後再試');
            }
            if (error.message.includes('超時')) {
                throw new Error('AI 分析超時，請重試');
            }
        }

        throw new Error(
            `AI 分析失敗: ${error instanceof Error ? error.message : '未知錯誤'}`
        );
    }
}

export interface TableAnalysisInput {
    tableName: string;
    columns: {
        name: string;
        type: string;
        samples: any[];
    }[];
    allTableNames?: string[];
    dataSourceContext?: {
        business_domain?: string;
        region?: string;
        description?: string;
    };
}

/**
 * Analyze an entire table schema in one batch
 * @param input Table schema and samples
 * @returns Map of column names to analysis results
 */
export async function analyzeTableSchema(
    input: TableAnalysisInput
): Promise<Record<string, AIAnalysisResult>> {
    if (!genAI) {
        throw new Error(
            'Gemini API 未初始化。請確認 GEMINI_API_KEY 已在 .env 中正確設定。'
        );
    }

    const { tableName, columns, allTableNames, dataSourceContext } = input;

    // Construct context string
    let contextStr = '';
    if (dataSourceContext) {
        contextStr = `
資料源業務情境 (Instance Context):
- 業務領域 (Domain): ${dataSourceContext.business_domain || '未指定'}
- 地區 (Region): ${dataSourceContext.region || '未指定'}
- 備註 (Note): ${dataSourceContext.description || '無'}
(請優先使用此業務情境來解釋欄位含義，例如若 Region=CN，金額欄位預設為人民幣)`;
    }

    // Build the prompt
    const prompt = `你是數據治理專家。請一次性分析以下資料表的所有欄位業務語意：

${contextStr}

資料庫全域 Context (共有 ${allTableNames?.length || 0} 張表)：
${allTableNames?.join(', ') || '無'}

(請利用上述表名來輔助推斷欄位的主外鍵關係，例如若存在 'orders' 表，則 'order_id' 極可能為外鍵)

表名：${tableName}

欄位列表：
${columns.map(c => `- ${c.name} (${c.type}) 樣本: ${JSON.stringify(c.samples.slice(0, 3))}`).join('\n')}

請嚴格返回一個 JSON 物件，Key 是欄位名稱，Value 是對應的分析結果：
{
  "column_name": {
    "businessName": "中文業務名稱",
    "description": "詳細描述",
    "tags": ["標籤1"]
  },
  ...
}

可用標籤類別：PII、財務、用戶資訊、地理位置、時間戳記、主鍵、外鍵、業務指標。
請確保只返回 JSON，不要其他內容。`;

    try {
        const model = genAI.getGenerativeModel({ model: modelName });

        // Use longer timeout for batch
        const timeout = parseInt(process.env.AI_ANALYSIS_TIMEOUT || '60000'); // 60s default
        const timeoutPromise = new Promise<never>((_, reject) => {
            setTimeout(() => reject(new Error('AI 分析超時')), timeout);
        });

        const resultPromise = model.generateContent(prompt);
        const result = await Promise.race([resultPromise, timeoutPromise]);

        const response = result.response;
        const text = response.text();

        // Parse JSON
        let jsonText = text.trim();
        if (jsonText.startsWith('```json')) {
            jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
        } else if (jsonText.startsWith('```')) {
            jsonText = jsonText.replace(/```\n?/g, '');
        }

        const analysisResults = JSON.parse(jsonText);

        // Log interaction
        logAIInteraction(modelName, 'Analyze Table Batch', prompt, jsonText);

        return analysisResults;

    } catch (error) {
        console.error('Gemini Table Batch Analysis Failed:', error);
        throw error;
    }
}

/**
 * Test Gemini API connection
 */
export async function testGeminiConnection(): Promise<boolean> {
    if (!genAI) {
        return false;
    }

    try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent('測試連線：請回覆 ok');
        const text = result.response.text();
        return text.length > 0;
    } catch (error) {
        console.error('Gemini 連線測試失敗:', error);
        return false;
    }

}



/**
 * Parse SQL to generate data lineage graph
 * @param sql SQL query string
 * @returns React Flow compatible nodes and edges
 */
import {
    canonicalizeLineage,
    fallbackSQLParse,
    type LineageResult
} from './lineage-validator';

// ... existing code ...

/**
 * Parse SQL to generate data lineage graph with column-level granularity
 * @param sql SQL query string
 * @returns React Flow compatible nodes and edges with validation
 */
export async function parseSQLToLineage(sql: string): Promise<LineageResult> {
    if (!genAI) {
        throw new Error('Gemini API 未初始化');
    }

    const cleanSQL = sql.replace(/\s+/g, ' ').trim();

    // 1. Try AI Parsing
    try {
        const model = genAI.getGenerativeModel({ model: modelName });

        const prompt = `你是 SQL 血緣分析專家。請分析以下 SQL，提取表級與欄位級血緣。
        
        SQL:
        ${cleanSQL}
        
        請嚴格返回符合以下 Zod Schema 的 JSON：
        {
          "nodes": [
            { "id": "orders", "type": "TABLE", "data": { "label": "orders" }, "position": { "x": 0, "y": 0 } },
            { "id": "monthly_report", "type": "REPORT", "data": { "label": "Monthly Report" }, "position": { "x": 500, "y": 0 } }
          ],
          "edges": [
            { 
              "id": "e1", 
              "source": "orders", 
              "target": "monthly_report", 
              "data": { 
                "relationType": "AI_INFERRED",
                "description": "訂單資料彙總到月報表" 
              } 
            }
          ]
        }
        
        規則：
        1. 識別所有來源表 (FROM/JOIN) 為 TABLE 節點。
        2. 識別目標 (INSERT/CREATE VIEW) 或最終結果集為 REPORT/VIEW 節點。
        3. 若 SQL 是查詢語句且無明確目標表，請創建一個虛擬節點 (type: REPORT) 代表結果。
        4. Node ID 使用小寫表名；報告使用描述性 ID。
        5. Position: 來源在左(x=0)，中間處理在中間(x=250)，結果在右(x=500)。
        6. 只返回 JSON，不要 Markdown。`;

        const result = await model.generateContent(prompt);
        let text = result.response.text();

        // Clean markdown
        if (text.startsWith('```json')) {
            text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
        } else if (text.startsWith('```')) {
            text = text.replace(/```\n?/g, '');
        }

        const rawResult = JSON.parse(text);

        // 2. Validate & Canonicalize
        const canonical = canonicalizeLineage(rawResult);
        return canonical;

    } catch (error) {
        console.warn('AI Lineage Parsing Failed, using fallback:', error);

        // 3. Deterministic Fallback
        const fallbackResult = fallbackSQLParse(cleanSQL);
        return fallbackResult;
    }
}

/**
 * Expand search query into related keywords using Gemini
 * @param query User search query
 * @returns Array of expanded keywords
 */
export async function expandSearchKeywords(query: string): Promise<string[]> {
    if (!genAI) {
        // Fallback if no API key
        return [query];
    }

    const prompt = `你是數據檢索專家。使用者正在搜尋："${query}"。
請擴充 3-5 個相關的關鍵字（包含同義詞、相關業務術語、英文翻譯），以便進行模糊搜尋。
只返回一個 JSON 字串陣列。

例如：
輸入："客戶合約"
輸出：["客戶合約", "customer contract", "agreement", "sales agreement", "客戶"]

輸入："${query}"
輸出：`;

    try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent(prompt);
        const response = result.response;
        let text = response.text();

        // Clean JSON
        let jsonText = text.trim();
        if (jsonText.startsWith('```json')) {
            jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
        } else if (jsonText.startsWith('```')) {
            jsonText = jsonText.replace(/```\n?/g, '');
        } else if (jsonText.startsWith('[')) {
            // text is likely just JSON
        } else {
            // Fallback cleanup
            const start = jsonText.indexOf('[');
            const end = jsonText.lastIndexOf(']');
            if (start !== -1 && end !== -1) {
                jsonText = jsonText.substring(start, end + 1);
            }
        }

        const keywords = JSON.parse(jsonText);
        if (Array.isArray(keywords)) {
            return keywords;
        }
        return [query];
    } catch (error) {
        console.warn('Keyword Expansion Failed:', error);
        return [query]; // Fail safe
    }
}

/**
 * Analyze data quality stats and generate a health summary
 * @param stats Object containing quality metrics
 * @returns AI generated health summary and score
 */
export async function analyzeDataQuality(stats: any): Promise<{ score: number, summary: string }> {
    if (!genAI) {
        return { score: 0, summary: 'AI 服務未啟用，僅顯示原始統計數據。' };
    }

    const prompt = `你是數據質量分析師。請根據以下統計數據，為管理者撰寫一份數據健康診斷報告。
    
    統計數據：
    ${JSON.stringify(stats, null, 2)}
    
    要求：
    1. 評分：根據數據的完整性、唯一性給予 0-100 的綜合評分。
    2. 摘要：敘述主要問題（如缺失值過高、只有一個唯一值等）或健康評價。
    3. 用專業但易懂的中文回答。
    4. 摘要控制在 80 字以內。
    
    請嚴格返回以下 JSON 格式：
    {
      "score": 數值,
      "summary": "診斷摘要內容"
    }`;

    try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent(prompt);
        let text = result.response.text().trim();

        // Clean JSON
        if (text.startsWith('```json')) {
            text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
        } else if (text.startsWith('```')) {
            text = text.replace(/```\n?/g, '');
        }

        return JSON.parse(text);
    } catch (error) {
        console.error('Quality Analysis Failed:', error);
        return { score: 50, summary: 'AI 分析暫時不可用，請查閱原始數據。' };
    }
}

// ─── Evidence Query Generation (Sprint 2) - Force Recompile ─────────────────

export interface EvidenceEdgeInput {
    source_table: string;
    source_column: string;
    target_table: string;
    target_column: string;
}

const FORBIDDEN_SQL_PATTERNS = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|MERGE|EXEC|EXECUTE|GRANT|REVOKE)\b/i;

/**
 * Validate that a SQL string is a safe SELECT query.
 * @throws Error if query is not safe
 */
export function validateSafeSelect(sql: string): void {
    const trimmed = sql.trim();
    if (!/^SELECT\b/i.test(trimmed)) {
        throw new Error('VALIDATION_FAILED: Query must start with SELECT');
    }
    if (FORBIDDEN_SQL_PATTERNS.test(trimmed)) {
        throw new Error('VALIDATION_FAILED: Query contains forbidden DDL/DML keywords');
    }
}

/**
 * Ensure a SQL query has a LIMIT clause (max 50 rows).
 */
function ensureLimit(sql: string, max: number = 50): string {
    if (/\bLIMIT\s+\d+/i.test(sql)) return sql;
    return `${sql.replace(/;\s*$/, '')} LIMIT ${max}`;
}

/**
 * Generate safe evidence queries for a lineage edge.
 * Produces SELECT-only queries joining source and target columns.
 * @param edge Edge metadata (source/target table+column)
 * @param conditions Optional WHERE clause from the request
 * @returns Object with sourceQuery and targetQuery
 */
export function generateEvidenceQuery(
    edge: EvidenceEdgeInput,
    conditions?: string | null
): { sourceQuery: string; targetQuery: string; joinQuery: string } {
    const { source_table, source_column, target_table, target_column } = edge;

    // Sanitize identifiers (allow only alphanumeric + underscore)
    const sanitize = (id: string) => id.replace(/[^a-zA-Z0-9_]/g, '');
    const st = sanitize(source_table);
    const sc = sanitize(source_column);
    const tt = sanitize(target_table);
    const tc = sanitize(target_column);

    const whereClause = conditions?.trim() ? ` WHERE ${conditions.trim()}` : '';

    const sourceQuery = ensureLimit(`SELECT ${sc} FROM ${st}${whereClause}`);
    const targetQuery = ensureLimit(`SELECT ${tc} FROM ${tt}${whereClause}`);
    const joinQuery = ensureLimit(
        `SELECT s.${sc} AS source_value, t.${tc} AS target_value ` +
        `FROM ${st} s INNER JOIN ${tt} t ON s.${sc} = t.${tc}${whereClause}`
    );

    // Safety validation
    [sourceQuery, targetQuery, joinQuery].forEach(validateSafeSelect);

    return { sourceQuery, targetQuery, joinQuery };
}
