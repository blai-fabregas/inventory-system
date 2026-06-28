// CategoryHandler.cpp — stub (fill in similar to ItemHandler.cpp)
#include "api/CategoryHandler.hpp"
#include "db/Database.hpp"
#include "utils/ResponseHelper.hpp"
#include "nlohmann/json.hpp"
using json = nlohmann::json;

void CategoryHandler::getAll(const httplib::Request&, httplib::Response& res) {
    try {
        auto rows = Database::instance().query("SELECT * FROM categories ORDER BY name");
        json arr = json::array();
        for (const auto& r : rows) {
            json c;
            c["id"]   = r["id"].as<int>();
            c["name"] = r["name"].c_str();
            c["description"] = r["description"].is_null() ? "" : r["description"].c_str();
            arr.push_back(c);
        }
        ResponseHelper::success(res, arr);
    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}

void CategoryHandler::create(const httplib::Request& req, httplib::Response& res) {
    try {
        json body = json::parse(req.body);
        std::string sql = "INSERT INTO categories (name, description) VALUES ('"
            + std::string(body["name"]) + "', '"
            + (body.contains("description") ? std::string(body["description"]) : "") + "') RETURNING id";
        auto result = Database::instance().execute(sql);
        json r; r["id"] = result[0]["id"].as<int>();
        res.status = 201;
        ResponseHelper::success(res, r);
    } catch (const std::exception& e) {
        ResponseHelper::error(res, 500, e.what());
    }
}
