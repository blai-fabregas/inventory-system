#pragma once
// ──────────────────────────────────────────────────────────────────────
// ItemHandler.hpp  —  HTTP route handlers for /api/items
// ──────────────────────────────────────────────────────────────────────
#include "httplib.h"
#include "models/Item.hpp"
#include <vector>

class ItemHandler {
public:
    // GET /api/items
    // Optional query params: ?category=1 &status=active &search=pen &page=1 &limit=20
    static void getAll(const httplib::Request& req, httplib::Response& res);

    // GET /api/items/:id
    static void getById(const httplib::Request& req, httplib::Response& res);

    // POST /api/items
    static void create(const httplib::Request& req, httplib::Response& res);

    // PUT /api/items/:id
    static void update(const httplib::Request& req, httplib::Response& res);

    // DELETE /api/items/:id  (soft-delete — sets status = 'archived')
    static void remove(const httplib::Request& req, httplib::Response& res);

    // GET /api/items/low-stock
    static void getLowStock(const httplib::Request& req, httplib::Response& res);

private:
    static std::vector<Item> fetchAll(const httplib::Request& req);
    static Item              fetchOne(int id);
    static bool              itemExists(int id);
};
