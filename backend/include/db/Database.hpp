#pragma once
// ──────────────────────────────────────────────────────────────────────
// Database.hpp  —  PostgreSQL connection pool wrapper (via libpqxx)
// ──────────────────────────────────────────────────────────────────────
#include <pqxx/pqxx>
#include <string>
#include <memory>
#include <stdexcept>

class Database {
public:
    // Singleton — one shared connection for the server process
    static Database& instance();

    // Initialize with connection string
    // e.g. "host=localhost dbname=inventory_db user=postgres password=secret"
    void connect(const std::string& connection_string);

    // Execute a query that returns rows
    pqxx::result query(const std::string& sql);

    // Execute a query that modifies data (INSERT/UPDATE/DELETE)
    pqxx::result execute(const std::string& sql);

    // Parameterised query helper — prevents SQL injection
    template<typename... Args>
    pqxx::result queryParams(const std::string& sql, Args&&... args);

    bool isConnected() const;

private:
    Database() = default;
    ~Database() = default;
    Database(const Database&) = delete;
    Database& operator=(const Database&) = delete;

    std::unique_ptr<pqxx::connection> conn_;
};
