#pragma once
#include "httplib.h"
#include "nlohmann/json.hpp"

class ResponseHelper {
public:
    static void success(httplib::Response& res, const nlohmann::json& data, int status = 200);
    static void error(httplib::Response& res, int status, const std::string& message);
};
