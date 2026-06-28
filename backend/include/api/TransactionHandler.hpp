#pragma once
#include "httplib.h"

class TransactionHandler {
public:
    static void getAll(const httplib::Request& req, httplib::Response& res);
    static void getByItem(const httplib::Request& req, httplib::Response& res);
    static void create(const httplib::Request& req, httplib::Response& res);
};
