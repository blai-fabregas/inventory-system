// ReportHandler.cpp
#include "api/ReportHandler.hpp"
#include "db/Database.hpp"
#include "utils/ResponseHelper.hpp"
#include "nlohmann/json.hpp"
using json = nlohmann::json;

void ReportHandler::summary(const httplib::Request&, httplib::Response& res) {
    try {
        auto rows = Database::instance().query("SELECT * FROM v_inventory_summary");
        json arr = json::array();
        for (const auto& r : rows) {
            json s;
            s["category"]        = r["category"].is_null() ? "Uncategorized" : r["category"].c_str();
            s["total_items"]     = r["total_items"].as<int>();
            s["total_quantity"]  = r["total_quantity"].as<int>();
            s["low_stock_count"] = r["low_stock_count"].as<int>();
            arr.push_back(s);
        }
        ResponseHelper::success(res, arr);
    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}

void ReportHandler::lowStock(const httplib::Request&, httplib::Response& res) {
    try {
        auto rows = Database::instance().query("SELECT * FROM v_low_stock");
        json arr = json::array();
        for (const auto& r : rows) {
            json i;
            i["id"]                  = r["id"].as<int>();
            i["item_code"]           = r["item_code"].c_str();
            i["name"]                = r["name"].c_str();
            i["category"]            = r["category"].is_null() ? "" : r["category"].c_str();
            i["quantity"]            = r["quantity"].as<int>();
            i["low_stock_threshold"] = r["low_stock_threshold"].as<int>();
            i["unit"]                = r["unit"].c_str();
            i["location"]            = r["location"].is_null() ? "" : r["location"].c_str();
            arr.push_back(i);
        }
        ResponseHelper::success(res, arr);
    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}
