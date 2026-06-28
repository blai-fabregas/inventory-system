// utils/JsonHelper.cpp — utility for safe JSON field extraction
#include "utils/JsonHelper.hpp"

std::string JsonHelper::getString(const nlohmann::json& j, const std::string& key, const std::string& def) {
    if (j.contains(key) && j[key].is_string()) return j[key].get<std::string>();
    return def;
}

int JsonHelper::getInt(const nlohmann::json& j, const std::string& key, int def) {
    if (j.contains(key) && j[key].is_number()) return j[key].get<int>();
    return def;
}
