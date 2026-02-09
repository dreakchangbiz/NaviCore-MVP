import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    serverComponentsExternalPackages: ['knex', 'better-sqlite3', 'sqlite3', 'mysql2', 'pg', 'oracledb', 'tedious', 'pg-query-stream'],
  },
};

export default nextConfig;
