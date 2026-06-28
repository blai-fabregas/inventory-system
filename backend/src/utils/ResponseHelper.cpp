// ──────────────────────────────────────────────────────────────────────
// ResponseHelper.cpp  —  Standard JSON response format
// ──────────────────────────────────────────────────────────────────────
#include "utils/ResponseHelper.hpp"
#include "nlohmann/json.hpp"

using json = nlohmann::json;

void ResponseHelper::success(httplib::Response& res, const nlohmann::json& data, int status) {
    json body;
    body["success"] = true;
    body["data"]    = data;
    res.status      = status;
    res.set_content(body.dump(), "application/json");
}

void ResponseHelper::error(httplib::Response& res, int status, const std::string& message) {
    json body;
    body["success"] = false;
    body["error"]   = message;
    res.status      = status;
    res.set_content(body.dump(), "application/json");
}
