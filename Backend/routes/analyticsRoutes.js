const express = require("express");
const router = express.Router();
const { Pool } = require("pg");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});


// DASHBOARD KPIs
router.get(
    "/dashboard",
    authenticate,
    authorize(["manager", "finance"]), async (req, res) => {
        try {

            // total vehicles
            const totalVehicles = await pool.query(
                "SELECT COUNT(*) FROM vehicles"
            );

            // vehicles on trip
            const activeFleet = await pool.query(
                "SELECT COUNT(*) FROM vehicles WHERE status = 'on_trip'"
            );

            // vehicles in maintenance
            const maintenance = await pool.query(
                "SELECT COUNT(*) FROM vehicles WHERE status = 'in_shop'"
            );

            // utilization
            const total = parseInt(totalVehicles.rows[0].count);
            const active = parseInt(activeFleet.rows[0].count);

            const utilization =
                total === 0 ? 0 : ((active / total) * 100).toFixed(2);

            res.json({
                total_vehicles: total,
                active_fleet: active,
                maintenance_alerts: parseInt(maintenance.rows[0].count),
                utilization_rate: utilization + "%",
            });

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: "Error fetching dashboard analytics" });
        }
    });


// VEHICLE COST REPORT
router.get("/costs", async (req, res) => {
    try {

        const result = await pool.query(`
      SELECT
        vehicles.id,
        vehicles.name,
        COALESCE(SUM(expenses.cost),0) AS total_cost
      FROM vehicles
      LEFT JOIN expenses
      ON vehicles.id = expenses.vehicle_id
      GROUP BY vehicles.id
      ORDER BY vehicles.id
    `);

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error fetching cost analytics" });
    }
});


module.exports = router;
