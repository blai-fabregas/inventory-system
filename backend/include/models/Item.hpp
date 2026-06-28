#pragma once
// ──────────────────────────────────────────────────────────────────────
// Item.hpp  —  Inventory Item model
// Lab-specific fields from INVENTORY 2025.xlsx are included below
// ──────────────────────────────────────────────────────────────────────
#include <string>
#include <optional>
#include "nlohmann/json.hpp"

struct Item {
    int         id          = 0;
    std::string item_code;
    std::string pup_serial_no;
    std::string inventory_no;
    std::string name;
    int         category_id = 0;
    std::string category_name;       // joined field
    std::string description;

    // Stock
    int         quantity    = 0;
    std::string unit        = "pcs";
    int         low_stock_threshold = 5;

    // Location & status
    std::string location;
    std::string status      = "active";

    // Lab inventory fields from the Excel workbook
    std::string lab_room;
    std::string equipment_condition = "WORKING";
    std::string remarks;
    std::string source_sheet = "Manual Entry";

    // Audit
    std::string created_at;
    std::string updated_at;
    std::string created_by;
    std::string updated_by;

    // Serialise to JSON
    nlohmann::json toJson() const;

    // Deserialise from JSON (for POST/PUT body)
    static Item fromJson(const nlohmann::json& j);
};

struct Transaction {
    int         id              = 0;
    int         item_id         = 0;
    std::string item_name;           // joined
    std::string transaction_type;    // stock_in | stock_out | adjustment | damaged | returned
    int         quantity_change = 0;
    int         quantity_before = 0;
    int         quantity_after  = 0;
    std::string reason;
    std::string reference_no;
    std::string performed_by;
    std::string transaction_date;

    nlohmann::json toJson() const;
    static Transaction fromJson(const nlohmann::json& j);
};
