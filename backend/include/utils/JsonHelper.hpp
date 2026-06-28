#pragma once
#include "nlohmann/json.hpp"
#include <string>

class JsonHelper {
public:
    static std::string getString(const nlohmann::json& j, const std::string& key, const std::string& def = "");
    static int         getInt   (const nlohmann::json& j, const std::string& key, int def = 0);
};
