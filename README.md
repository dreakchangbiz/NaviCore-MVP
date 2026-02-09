# NaviCore MVP - AI-Enhanced Data Governance Platform

<div align="center">

![NaviCore Logo](https://via.placeholder.com/150x50?text=NaviCore+MVP)

**An intelligent, automated governance platform for modern data stacks.**

[Features](#features) • [Installation](#installation) • [Usage](#usage) • [Architecture](#architecture)

</div>

## 🚀 Features

- **🤖 AI Intelligent Tagging**: Automatically analyzes column data to suggest business names, descriptions, and privacy tags using Google Gemini 2.0 Flash.
- **🧬 Data Lineage Visualization**: Visualizes SQL dependencies and data flow using interactive React Flow graphs.
- **🔍 Semantic Search (OmniSearch)**: Fuzzy search across all metadata assets with AI-powered keyword expansion.
- **🛡️ Governance Pipeline (The Moat)**: Enforces 4-stage quality gates (Requirement, Design, Quality, Verification) before asset release.
- **📊 Master Dashboard**: Unified view of system health, governance coverage, and quality metrics.
- **🔌 Auto-API & Export**: Dynamic REST API generation for any governed table and one-click BI (CSV/JSON) export.
- **⚡ Performance**: Built on Next.js 15 (App Router) and Tailwind CSS for blazing fast performance.

## 🛠️ Tech Stack

- **Frontend**: Next.js 15, React 18, Tailwind CSS, Lucide Icons, React Flow, Next-Themes (Dark Mode).
- **Backend**: Next.js API Routes, Node-Cron (Scheduler).
- **Database**: MySQL 8.0.
- **AI Engine**: Google Gemini 2.0 Flash (via Google Generative AI SDK).
- **DevOps**: Custom "Gate" Audit Trail System.

## 📦 Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-org/navicore-platform.git
   cd navicore-platform
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure Environment**
   Create a `.env` file in the root directory:
   ```env
   # Database
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=navicore_db

   # AI Services
   GEMINI_API_KEY=your_gemini_key
   GEMINI_MODEL=gemini-2.0-flash-exp

   # Security
   API_ACCESS_TOKEN=your_secure_token
   ```

4. **Initialize Database**
   Run the migration API manually once (or let the app do it on first load):
   ```bash
   curl http://localhost:3000/api/migrate
   ```

5. **Start the Development Server**
   ```bash
   npm run dev
   ```
   Access the app at `http://localhost:3000`.

## 🏗️ Architecture

```mermaid
graph TD
    subgraph "Frontend Layer (Next.js)"
        UI[Dashboard UI]
        G[Governance Stats]
        L[Lineage Graph]
        S[OmniSearch]
    end

    subgraph "API Layer"
        M[Metadata Ingest]
        Q[Quality Profiler]
        A[Auto-API]
        V[Verify Gate]
    end

    subgraph "Core Services"
        Gemini[🤖 Gemini AI]
        Cron[⏰ Scheduler]
        Gate[🛡️ Audit Gate Log]
    end

    subgraph "Data Layer"
        DB[(MySQL)]
    end

    UI --> M
    UI --> Q
    UI --> A
    
    M --> DB
    Q --> DB
    A --> DB
    
    Q --> Gemini
    L --> Gemini
    S --> Gemini
    
    Cron --> Q
    Q --> Gate
    V --> Gate
```

## 📖 Usage Guide

### 1. Asset Discovery
- Navigate to the **Home Dashboard**.
- Click **"Refresh"** to scan your MySQL database for new tables.
- Use **OmniSearch** to find assets by fuzzy business terms (e.g., "Client Money" -> finds `customer_transactions`).

### 2. AI Governance
- Click on any table to enter **Asset Details**.
- In the **Overview** tab, review AI-generated descriptions.
- In **Quality Report**, check the AI Health Assessment and Null Rates.

### 3. Data Services
- Use the **API Access** tab to get your secure `curl` command.
- Click **Export CSV** to download a governed data dictionary for PowerBI.

### 4. Release Process
- (Admin Only) Trigger `/api/governance/verify` to run the Gate 0-4 protocol.
- Only assets passing all gates are marked "Released".

## 📄 License

MIT © 2026 NaviCore Team.
