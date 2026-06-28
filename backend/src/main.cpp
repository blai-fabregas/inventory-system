// ──────────────────────────────────────────────────────────────────────
// main.cpp  —  Entry point for the Inventory REST API server
// Dependencies: cpp-httplib, nlohmann/json, libpqxx
// ──────────────────────────────────────────────────────────────────────
#include "httplib.h"
#include "db/Database.hpp"
#include "api/ItemHandler.hpp"
#include "api/CategoryHandler.hpp"
#include "api/TransactionHandler.hpp"
#include "api/ReportHandler.hpp"

#include <iostream>
#include <cstdlib>

// ── Config ─────────────────────────────────────────────────────────────
// Optional environment variable:
//   DATABASE_URL="host=localhost dbname=inventory_db user=postgres password=yourpassword"
const char* DEFAULT_DB_CONN = "host=localhost dbname=inventory_db user=postgres password=yourpassword";
const int   PORT            = 8080;
const char* HOST            = "0.0.0.0";

// ── CORS middleware helper ─────────────────────────────────────────────
void addCORSHeaders(httplib::Response& res) {
    res.set_header("Access-Control-Allow-Origin",  "*");
    res.set_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.set_header("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

int main() {
    // 1. Connect to PostgreSQL
    try {
        const char* envConn = std::getenv("DATABASE_URL");
        Database::instance().connect(envConn ? envConn : DEFAULT_DB_CONN);
        std::cout << "[DB] Connected to PostgreSQL\n";
    } catch (const std::exception& e) {
        std::cerr << "[DB] Connection failed: " << e.what() << "\n";
        return 1;
    }

    // 2. HTTP server
    httplib::Server svr;

    // 3. CORS preflight for all routes
    svr.Options("/api/.*", [](const httplib::Request&, httplib::Response& res) {
        addCORSHeaders(res);
        res.status = 204;
    });

    // 4. Health check
    svr.Get("/health", [](const httplib::Request&, httplib::Response& res) {
        res.set_content(R"({"status":"ok"})", "application/json");
    });

    // ── Item routes ───────────────────────────────────────────────────
    svr.Get ("/api/items",            ItemHandler::getAll);
    svr.Get ("/api/items/low-stock",  ItemHandler::getLowStock);
    svr.Get ("/api/items/:id",        ItemHandler::getById);
    svr.Post("/api/items",            ItemHandler::create);
    svr.Put ("/api/items/:id",        ItemHandler::update);
    svr.Delete("/api/items/:id",      ItemHandler::remove);

    // ── Category routes ───────────────────────────────────────────────
    svr.Get ("/api/categories",       CategoryHandler::getAll);
    svr.Post("/api/categories",       CategoryHandler::create);

    // ── Transaction / stock movement routes ───────────────────────────
    svr.Get ("/api/transactions",           TransactionHandler::getAll);
    svr.Post("/api/transactions",           TransactionHandler::create);
    svr.Get ("/api/transactions/item/:id",  TransactionHandler::getByItem);

    // ── Reports ───────────────────────────────────────────────────────
    svr.Get("/api/reports/summary",    ReportHandler::summary);
    svr.Get("/api/reports/low-stock",  ReportHandler::lowStock);

    // 5. Add CORS to all responses
    svr.set_post_routing_handler([](const httplib::Request&, httplib::Response& res) {
        addCORSHeaders(res);
    });

    // 6. Start
    std::cout << "[SERVER] Listening on http://" << HOST << ":" << PORT << "\n";
    svr.listen(HOST, PORT);

    return 0;
}
