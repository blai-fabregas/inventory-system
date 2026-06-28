// ──────────────────────────────────────────────────────────────────────
// Database.cpp  —  PostgreSQL connection singleton implementation
// ──────────────────────────────────────────────────────────────────────
#include "db/Database.hpp"
#include <iostream>

Database& Database::instance() {
    static Database db;
    return db;
}

void Database::connect(const std::string& connection_string) {
    try {
        conn_ = std::make_unique<pqxx::connection>(connection_string);
        if (!conn_->is_open()) {
            throw std::runtime_error("Connection object created but not open.");
        }
    } catch (const pqxx::broken_connection& e) {
        throw std::runtime_error(std::string("PostgreSQL connection error: ") + e.what());
    }
}

pqxx::result Database::query(const std::string& sql) {
    if (!isConnected()) throw std::runtime_error("Database not connected.");
    pqxx::nontransaction txn(*conn_);
    return txn.exec(sql);
}

pqxx::result Database::execute(const std::string& sql) {
    if (!isConnected()) throw std::runtime_error("Database not connected.");
    pqxx::work txn(*conn_);
    pqxx::result res = txn.exec(sql);
    txn.commit();
    return res;
}

bool Database::isConnected() const {
    return conn_ && conn_->is_open();
}
