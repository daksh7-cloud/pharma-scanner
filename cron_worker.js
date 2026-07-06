const sqlite3 = require('sqlite3').verbose();
const cron = require('node-cron');
const twilio = require('twilio');

// 1. Configure your Twilio Engine Keys
const accountSid = process.env.TWILIO_ACCOUNT_SID; 
const authToken = process.env.TWILIO_AUTH_TOKEN; 
const client = twilio(accountSid, authToken);

// 2. Open your existing SQLite Database
const db = new sqlite3.Database('./mock_erp.db', sqlite3.OPEN_READWRITE, (err) => {
    if (err) return console.error("[DB ERROR]", err.message);
    console.log("[SYSTEM] Connected to mock_erp.db for scanning.");
});

// 3. Define the WhatsApp Transmission Function
function sendWhatsAppAlert(drugName, batch, expiry, quantity) {
    client.messages.create({
        from: 'whatsapp:+14155238886', // The fixed Twilio sandbox phone number
        to: 'whatsapp:+918764191411', // Your phone number with country code (e.g. +91...)
        body: `⚠️ *PHARMA EXPIRY ALERT*\n\n*Medicine:* ${drugName}\n*Batch:* ${batch}\n*Expiry Date:* ${expiry}\n*Stock Left:* ${quantity} units\n\n_Action required: Check shelf inventory._`
    })
    .then(message => console.log(`[WHATSAPP SUCCESS] Sent alert for ${drugName}. SID: ${message.sid}`))
    .catch(error => console.error(`[WHATSAPP ERROR] Failed to send for ${drugName}:`, error.message));
}

// 4. Setup the Automated Scheduler (The Cron Job)
// '* * * * *' fires this function every single minute so you can test it instantly.
cron.schedule('* * * * *', () => {
    console.log("\n[NIGHT WATCHMAN] Clock struck. Scanning database rows...");

    // Grab everything out of your database
    const sql = `SELECT * FROM inventory`;

    db.all(sql, [], (err, rows) => {
        if (err) return console.error("[SQL ERROR]", err.message);

        if (rows.length === 0) {
            return console.log("[NIGHT WATCHMAN] Database is empty. No items to alert.");
        }

        console.log(`[NIGHT WATCHMAN] Found ${rows.length} records. Processing alerts...`);

        // For testing, we fire an alert for every item in the database instantly
        rows.forEach(item => {
            console.log(`[TRIGGER] Dispatching wire for: ${item.drug_name}`);
            sendWhatsAppAlert(item.drug_name, item.batch_number, item.expiry_date, item.quantity);
        });
    });
});