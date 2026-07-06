const express = require('express');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai');
const sqlite3 = require('sqlite3').verbose(); // <-- We added the database engine
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// --- PIECE 4: MOCK ERP DATABASE SETUP ---
// This creates a physical file named 'mock_erp.db' in your folder
const db = new sqlite3.Database('./mock_erp.db', (err) => {
    if (err) {
        console.error("Database Error:", err.message);
    } else {
        console.log("Connected to Mock ERP Database.");
    }
});

// Create the Inventory Table (This represents the digital shelf)
db.run(`CREATE TABLE IF NOT EXISTS inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    drug_name TEXT,
    batch_number TEXT,
    expiry_date TEXT,
    quantity TEXT
)`);
// ----------------------------------------

app.post('/parse-invoice', async (req, res) => {
    try {
        const base64Image = req.body.image;

        // The AI Engine
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [
                { inlineData: { data: base64Image, mimeType: 'image/jpeg' } },
                "You are a pharmaceutical data extractor. Extract the core medicine data. The column headers will vary by pharmacy, but your goal is to logically identify and extract: the primary Brand Name or medicine name (map to drug_name), the batch or lot code (map to batch_number), the expiration date (map to expiry_date), and the physical quantity including freebies (map to quantity). Treat all extracted values as raw text strings. Ignore all pricing, taxes, HSN codes, totals, and dealer information."
            ],
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        medicines: {
                            type: "ARRAY", 
                            items: {
                                type: "OBJECT",
                                properties: {
                                    drug_name: { type: "STRING" },
                                    batch_number: { type: "STRING" },
                                    expiry_date: { type: "STRING" },
                                    quantity: { type: "STRING" }
                                }
                            }
                        }
                    }
                }
            }
        });

        const extractedData = JSON.parse(response.text);
        const medicines = extractedData.medicines || [];

        // --- PIECE 4: SAVE TO DATABASE ---
        // Loop through every extracted medicine and write it permanently to the file
        medicines.forEach((med) => {
            db.run(
                `INSERT INTO inventory (drug_name, batch_number, expiry_date, quantity) VALUES (?, ?, ?, ?)`,
                [med.drug_name, med.batch_number, med.expiry_date, med.quantity],
                function(err) {
                    if (err) {
                        console.error("Failed to save to database:", err.message);
                    } else {
                        console.log(`[DATABASE] Saved ${med.drug_name} (Batch: ${med.batch_number}) to mock_erp.db`);
                    }
                }
            );
        });
        // ---------------------------------

        // Send the data back to your frontend so your CSV still downloads perfectly
        res.json(extractedData);
    } catch (error) {
        console.error("Internal Engine Parsing Error:", error);
        res.status(500).json({ error: "Failed to parse document cleanly" });
    }
});

app.listen(3000, () => console.log('Backend engine active on http://localhost:3000'));