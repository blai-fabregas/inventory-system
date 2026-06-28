#pragma once
#include "httplib.h"
class ReportHandler {
public:
    static void summary(const httplib::Request& req, httplib::Response& res);
    static void lowStock(const httplib::Request& req, httplib::Response& res);
};
