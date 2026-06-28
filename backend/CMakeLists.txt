cmake_minimum_required(VERSION 3.16)
project(InventoryServer VERSION 1.0)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# ── Find dependencies ─────────────────────────────────────────────────
find_package(PostgreSQL REQUIRED)

# nlohmann/json (header-only — put json.hpp in backend/include/)
# cpp-httplib  (header-only — put httplib.h  in backend/include/)
# libpqxx      (install via: sudo apt install libpqxx-dev)
find_library(PQXX_LIB pqxx REQUIRED)

# ── Sources ───────────────────────────────────────────────────────────
set(SOURCES
    src/main.cpp
    src/db/Database.cpp
    src/api/ItemHandler.cpp
    src/api/CategoryHandler.cpp
    src/api/TransactionHandler.cpp
    src/api/ReportHandler.cpp
    src/utils/JsonHelper.cpp
    src/utils/ResponseHelper.cpp
)

add_executable(inventory-server ${SOURCES})

target_include_directories(inventory-server PRIVATE
    include
    ${PostgreSQL_INCLUDE_DIRS}
)

target_link_libraries(inventory-server PRIVATE
    ${PQXX_LIB}
    ${PostgreSQL_LIBRARIES}
    pthread
)

# ── Build type ────────────────────────────────────────────────────────
if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Release)
endif()

message(STATUS "Build type: ${CMAKE_BUILD_TYPE}")
message(STATUS "PostgreSQL: ${PostgreSQL_INCLUDE_DIRS}")
