const express = require("express");
const router = express.Router();
const { Pool } = require("pg");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});


// ➕ Add Maintenance Log
router.post(
    "/",
    authenticate,
    authorize(["manager"]),
    async (req, res) => {
        try {
            const { vehicle_id, service_type, cost, notes } = req.body;

            // check vehicle exists
            const vehicleCheck = await pool.query(
                "SELECT * FROM vehicles WHERE id = $1",
                [vehicle_id]
            );

            if (vehicleCheck.rows.length === 0) {
                return res.status(404).json({ error: "Vehicle not found" });
            }

            // insert maintenance log
            const result = await pool.query(
                `INSERT INTO maintenance_logs (vehicle_id, service_type, cost, notes)
       VALUES ($1,$2,$3,$4)
       RETURNING *`,
                [vehicle_id, service_type, cost, notes]
            );

            // update vehicle status → in_shop
            await pool.query(
                "UPDATE vehicles SET status = 'in_shop' WHERE id = $1",
                [vehicle_id]
            );

            res.status(201).json(result.rows[0]);

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: "Error adding maintenance log" });
        }
    });


// 📋 Get Maintenance Logs
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT maintenance_logs.*, vehicles.name AS vehicle_name
      FROM maintenance_logs
      JOIN vehicles ON maintenance_logs.vehicle_id = vehicles.id
      ORDER BY maintenance_logs.id DESC
    `);

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error fetching maintenance logs" });
    }
});


module.exports = router;
