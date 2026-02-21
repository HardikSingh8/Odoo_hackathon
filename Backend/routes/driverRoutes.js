const express = require("express");
const router = express.Router();
const { Pool } = require("pg");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});


// ➕ Create Driver
router.post("/", async (req, res) => {
    try {
        const { name, license_number, license_type, license_expiry } = req.body;

        const result = await pool.query(
            `INSERT INTO drivers (name, license_number, license_type, license_expiry)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
            [name, license_number, license_type, license_expiry]
        );

        res.status(201).json(result.rows[0]);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error creating driver" });
    }
});


// 📋 Get All Drivers
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM drivers ORDER BY id DESC"
        );

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error fetching drivers" });
    }
});


module.exports = router;