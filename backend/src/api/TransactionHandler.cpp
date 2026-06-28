// TransactionHandler.cpp — stub
#include "api/TransactionHandler.hpp"
#include "db/Database.hpp"
#include "utils/ResponseHelper.hpp"
#include "nlohmann/json.hpp"
using json = nlohmann::json;

void TransactionHandler::getAll(const httplib::Request&, httplib::Response& res) {
    try {
        auto rows = Database::instance().query(
            "SELECT t.*, i.name AS item_name FROM transactions t "
            "JOIN items i ON t.item_id = i.id ORDER BY t.transaction_date DESC LIMIT 200");
        json arr = json::array();
        for (const auto& r : rows) {
            json tx;
            tx["id"]               = r["id"].as<int>();
            tx["item_id"]          = r["item_id"].as<int>();
            tx["item_name"]        = r["item_name"].c_str();
            tx["transaction_type"] = r["transaction_type"].c_str();
            tx["quantity_change"]  = r["quantity_change"].as<int>();
            tx["quantity_before"]  = r["quantity_before"].as<int>();
            tx["quantity_after"]   = r["quantity_after"].as<int>();
            tx["reason"]           = r["reason"].is_null() ? "" : r["reason"].c_str();
            tx["reference_no"]     = r["reference_no"].is_null() ? "" : r["reference_no"].c_str();
            tx["performed_by"]     = r["performed_by"].is_null() ? "" : r["performed_by"].c_str();
            tx["transaction_date"] = r["transaction_date"].c_str();
            arr.push_back(tx);
        }
        ResponseHelper::success(res, arr);
    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}

void TransactionHandler::getByItem(const httplib::Request& req, httplib::Response& res) {
    try {
        int item_id = std::stoi(req.path_params.at("id"));
        auto rows = Database::instance().query(
            "SELECT * FROM transactions WHERE item_id = " + std::to_string(item_id) +
            " ORDER BY transaction_date DESC");
        json arr = json::array();
        for (const auto& r : rows) {
            json tx;
            tx["id"]               = r["id"].as<int>();
            tx["transaction_type"] = r["transaction_type"].c_str();
            tx["quantity_change"]  = r["quantity_change"].as<int>();
            tx["quantity_before"]  = r["quantity_before"].as<int>();
            tx["quantity_after"]   = r["quantity_after"].as<int>();
            tx["reason"]           = r["reason"].is_null() ? "" : r["reason"].c_str();
            tx["performed_by"]     = r["performed_by"].is_null() ? "" : r["performed_by"].c_str();
            tx["transaction_date"] = r["transaction_date"].c_str();
            arr.push_back(tx);
        }
        ResponseHelper::success(res, arr);
    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}

void TransactionHandler::create(const httplib::Request& req, httplib::Response& res) {
    try {
        json body = json::parse(req.body);
        auto& db  = Database::instance();

        int item_id = body["item_id"].get<int>();
        int qty_change = body["quantity_change"].get<int>();
        std::string tx_type = body["transaction_type"].get<std::string>();

        // Get current quantity
        auto cur = db.query("SELECT quantity FROM items WHERE id = " + std::to_string(item_id));
        if (cur.empty()) { ResponseHelper::error(res, 404, "Item not found"); return; }

        int qty_before = cur[0]["quantity"].as<int>();
        int qty_after  = (tx_type == "stock_in" || tx_type == "returned")
            ? qty_before + qty_change
            : qty_before - qty_change;

        if (qty_after < 0) { ResponseHelper::error(res, 400, "Quantity cannot go below 0"); return; }

        // Insert transaction
        std::string insert_sql =
            "INSERT INTO transactions (item_id, transaction_type, quantity_change, quantity_before, quantity_after, reason, reference_no, performed_by) VALUES ("
            + std::to_string(item_id) + ", '" + tx_type + "', "
            + std::to_string(qty_change) + ", " + std::to_string(qty_before) + ", " + std::to_string(qty_after)
            + ", '" + (body.contains("reason") ? std::string(body["reason"]) : "") + "'"
            + ", '" + (body.contains("reference_no") ? std::string(body["reference_no"]) : "") + "'"
            + ", '" + (body.contains("performed_by") ? std::string(body["performed_by"]) : "") + "'"
            + ")";
        db.execute(insert_sql);

        // Update item quantity
        db.execute("UPDATE items SET quantity = " + std::to_string(qty_after) + " WHERE id = " + std::to_string(item_id));

        json r; r["message"] = "Transaction logged"; r["quantity_after"] = qty_after;
        res.status = 201;
        ResponseHelper::success(res, r);
    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}
