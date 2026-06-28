// ──────────────────────────────────────────────────────────────────────
// ItemHandler.cpp  —  CRUD handlers for laboratory inventory items
// ──────────────────────────────────────────────────────────────────────
#include "api/ItemHandler.hpp"
#include "db/Database.hpp"
#include "utils/ResponseHelper.hpp"
#include "nlohmann/json.hpp"
#include <sstream>

using json = nlohmann::json;

namespace {
std::string quote(const std::string& value) {
    std::string escaped;
    escaped.reserve(value.size());
    for (char ch : value) {
        if (ch == '\'') escaped += "''";
        else escaped += ch;
    }
    return "'" + escaped + "'";
}

std::string getString(const json& body, const std::string& key, const std::string& fallback = "") {
    if (!body.contains(key) || body[key].is_null()) return fallback;
    if (body[key].is_string()) return body[key].get<std::string>();
    return body[key].dump();
}

int getInt(const json& body, const std::string& key, int fallback = 0) {
    if (!body.contains(key) || body[key].is_null()) return fallback;
    if (body[key].is_number_integer()) return body[key].get<int>();
    if (body[key].is_number()) return static_cast<int>(body[key].get<double>());
    try { return std::stoi(body[key].get<std::string>()); }
    catch (...) { return fallback; }
}

std::string nullableInt(int value) {
    return value > 0 ? std::to_string(value) : "NULL";
}

json rowToItem(const pqxx::row& row) {
    json item;
    item["id"]                  = row["id"].as<int>();
    item["item_code"]           = row["item_code"].c_str();
    item["pup_serial_no"]       = row["pup_serial_no"].is_null() ? "" : row["pup_serial_no"].c_str();
    item["inventory_no"]        = row["inventory_no"].is_null() ? nullptr : json(row["inventory_no"].c_str());
    item["name"]                = row["name"].c_str();
    item["category_id"]         = row["category_id"].is_null() ? 0 : row["category_id"].as<int>();
    item["category_name"]       = row["category_name"].is_null() ? "Uncategorized" : row["category_name"].c_str();
    item["description"]         = row["description"].is_null() ? "" : row["description"].c_str();
    item["quantity"]            = row["quantity"].as<int>();
    item["unit"]                = row["unit"].c_str();
    item["low_stock_threshold"] = row["low_stock_threshold"].as<int>();
    item["location"]            = row["location"].is_null() ? "" : row["location"].c_str();
    item["lab_room"]            = row["lab_room"].is_null() ? "" : row["lab_room"].c_str();
    item["equipment_condition"] = row["equipment_condition"].is_null() ? "" : row["equipment_condition"].c_str();
    item["remarks"]             = row["remarks"].is_null() ? "" : row["remarks"].c_str();
    item["source_sheet"]        = row["source_sheet"].is_null() ? "" : row["source_sheet"].c_str();
    item["status"]              = row["status"].c_str();
    item["created_at"]          = row["created_at"].c_str();
    item["updated_at"]          = row["updated_at"].c_str();
    item["created_by"]          = row["created_by"].is_null() ? "" : row["created_by"].c_str();
    item["updated_by"]          = row["updated_by"].is_null() ? "" : row["updated_by"].c_str();
    return item;
}
}

// ── GET /api/items ────────────────────────────────────────────────────
void ItemHandler::getAll(const httplib::Request& req, httplib::Response& res) {
    try {
        std::string sql = R"(
            SELECT i.*, c.name AS category_name
            FROM items i
            LEFT JOIN categories c ON i.category_id = c.id
            WHERE 1=1
        )";

        if (req.has_param("status"))
            sql += " AND i.status = " + quote(req.get_param_value("status"));

        if (req.has_param("category"))
            sql += " AND i.category_id = " + req.get_param_value("category");

        if (req.has_param("search")) {
            std::string q = req.get_param_value("search");
            sql += " AND ("
                   "i.name ILIKE '%' || " + quote(q) + " || '%' OR "
                   "i.item_code ILIKE '%' || " + quote(q) + " || '%' OR "
                   "i.pup_serial_no ILIKE '%' || " + quote(q) + " || '%' OR "
                   "i.location ILIKE '%' || " + quote(q) + " || '%' OR "
                   "i.equipment_condition ILIKE '%' || " + quote(q) + " || '%' OR "
                   "i.remarks ILIKE '%' || " + quote(q) + " || '%')";
        }

        sql += " ORDER BY i.name ASC";

        pqxx::result rows = Database::instance().query(sql);
        json items = json::array();
        for (const auto& row : rows) items.push_back(rowToItem(row));
        ResponseHelper::success(res, items);

    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}

// ── GET /api/items/:id ────────────────────────────────────────────────
void ItemHandler::getById(const httplib::Request& req, httplib::Response& res) {
    try {
        int id = std::stoi(req.path_params.at("id"));
        std::string sql = R"(
            SELECT i.*, c.name AS category_name
            FROM items i
            LEFT JOIN categories c ON i.category_id = c.id
            WHERE i.id = )" + std::to_string(id);

        pqxx::result rows = Database::instance().query(sql);
        if (rows.empty()) {
            ResponseHelper::error(res, 404, "Item not found.");
            return;
        }
        ResponseHelper::success(res, rowToItem(rows[0]));

    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}

// ── POST /api/items ───────────────────────────────────────────────────
void ItemHandler::create(const httplib::Request& req, httplib::Response& res) {
    try {
        json body = json::parse(req.body);
        if (!body.contains("name") || !body.contains("item_code")) {
            ResponseHelper::error(res, 400, "Missing required fields: name, item_code");
            return;
        }

        int categoryId = getInt(body, "category_id", 0);
        std::string sql =
            "INSERT INTO items ("
            "item_code, pup_serial_no, inventory_no, name, category_id, description, "
            "quantity, unit, low_stock_threshold, location, lab_room, "
            "equipment_condition, remarks, source_sheet, status, created_by"
            ") VALUES ("
            + quote(getString(body, "item_code")) + ", "
            + quote(getString(body, "pup_serial_no", getString(body, "item_code"))) + ", "
            + quote(getString(body, "inventory_no")) + ", "
            + quote(getString(body, "name")) + ", "
            + nullableInt(categoryId) + ", "
            + quote(getString(body, "description")) + ", "
            + std::to_string(getInt(body, "quantity", 0)) + ", "
            + quote(getString(body, "unit", "pcs")) + ", "
            + std::to_string(getInt(body, "low_stock_threshold", 0)) + ", "
            + quote(getString(body, "location")) + ", "
            + quote(getString(body, "lab_room")) + ", "
            + quote(getString(body, "equipment_condition", "WORKING")) + ", "
            + quote(getString(body, "remarks")) + ", "
            + quote(getString(body, "source_sheet", "Manual Entry")) + ", "
            + quote(getString(body, "status", "active")) + ", "
            + quote(getString(body, "created_by", "system"))
            + ") RETURNING id";

        pqxx::result result = Database::instance().execute(sql);
        json response;
        response["message"] = "Item created successfully";
        response["id"]      = result[0]["id"].as<int>();
        ResponseHelper::success(res, response, 201);

    } catch (const json::parse_error&) {
        ResponseHelper::error(res, 400, "Invalid JSON body");
    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}

// ── PUT /api/items/:id ────────────────────────────────────────────────
void ItemHandler::update(const httplib::Request& req, httplib::Response& res) {
    try {
        int  id   = std::stoi(req.path_params.at("id"));
        json body = json::parse(req.body);

        std::string set_clause;
        auto addString = [&](const std::string& key, const std::string& column) {
            if (body.contains(key)) set_clause += column + " = " + quote(getString(body, key)) + ", ";
        };
        auto addInt = [&](const std::string& key, const std::string& column) {
            if (body.contains(key)) set_clause += column + " = " + std::to_string(getInt(body, key, 0)) + ", ";
        };

        addString("item_code", "item_code");
        addString("pup_serial_no", "pup_serial_no");
        addString("inventory_no", "inventory_no");
        addString("name", "name");
        if (body.contains("category_id")) set_clause += "category_id = " + nullableInt(getInt(body, "category_id", 0)) + ", ";
        addString("description", "description");
        addInt("quantity", "quantity");
        addString("unit", "unit");
        addInt("low_stock_threshold", "low_stock_threshold");
        addString("location", "location");
        addString("lab_room", "lab_room");
        addString("equipment_condition", "equipment_condition");
        addString("remarks", "remarks");
        addString("source_sheet", "source_sheet");
        addString("status", "status");
        addString("updated_by", "updated_by");

        if (set_clause.empty()) {
            ResponseHelper::error(res, 400, "No fields to update.");
            return;
        }

        set_clause = set_clause.substr(0, set_clause.size() - 2);
        Database::instance().execute("UPDATE items SET " + set_clause + " WHERE id = " + std::to_string(id));

        json response;
        response["message"] = "Item updated successfully";
        ResponseHelper::success(res, response);

    } catch (const json::parse_error&) {
        ResponseHelper::error(res, 400, "Invalid JSON body");
    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}

// ── DELETE /api/items/:id  (soft delete) ──────────────────────────────
void ItemHandler::remove(const httplib::Request& req, httplib::Response& res) {
    try {
        int id = std::stoi(req.path_params.at("id"));
        Database::instance().execute("UPDATE items SET status = 'archived' WHERE id = " + std::to_string(id));
        json response;
        response["message"] = "Item archived successfully";
        ResponseHelper::success(res, response);

    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}

// ── GET /api/items/low-stock ──────────────────────────────────────────
void ItemHandler::getLowStock(const httplib::Request&, httplib::Response& res) {
    try {
        pqxx::result rows = Database::instance().query(R"(
            SELECT v.*, c.id AS category_id, c.name AS category_name, i.description,
                   i.created_at, i.updated_at, i.created_by, i.updated_by
            FROM v_low_stock v
            JOIN items i ON i.id = v.id
            LEFT JOIN categories c ON i.category_id = c.id
        )");

        json items = json::array();
        for (const auto& row : rows) items.push_back(rowToItem(row));
        ResponseHelper::success(res, items);

    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}
