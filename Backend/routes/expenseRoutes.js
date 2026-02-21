const express = require("express");
const router = express.Router();
const { Pool } = require("pg");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});


// ➕ Add Expense / Fuel Log
router.post(
    "/",
    authenticate,
    authorize(["finance"]),
    async (req, res) => {
        try {
            const { vehicle_id, trip_id, type, liters, cost } = req.body;

            const result = await pool.query(
                `INSERT INTO expenses (vehicle_id, trip_id, type, liters, cost)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING *`,
                [vehicle_id, trip_id, type, liters, cost]
            );

            res.status(201).json(result.rows[0]);

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: "Error adding expense" });
        }
    });


// 📋 Get All Expenses
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT expenses.*, vehicles.name AS vehicle_name
      FROM expenses
      JOIN vehicles ON expenses.vehicle_id = vehicles.id
      ORDER BY expenses.id DESC
    `);

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error fetching expenses" });
    }
});


module.exports = router;
