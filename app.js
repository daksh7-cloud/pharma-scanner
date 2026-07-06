const cameraInput = document.getElementById('cameraInput');
const status = document.getElementById('status');
const outputTable = document.getElementById('outputTable');
const tableBody = document.getElementById('tableBody');

// Triggered automatically when you snap or upload a picture
cameraInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    status.innerText = "Status: Reading image file...";
    
    const reader = new FileReader();
    reader.onload = function(event) {
        const base64Data = event.target.result.split(',')[1];
        sendToAI(base64Data);
    };
    reader.readAsDataURL(file);
});

function sendToAI(base64Image) {
    status.innerText = "Status: AI is parsing data from photo... please wait.";
    status.style.color = "blue";

    fetch('http://localhost:3000/parse-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Image })
    })
    .then(res => res.json())
    .then(data => {
        status.innerText = "Status: Done! CSV Downloaded.";
        status.style.color = "green";
        tableBody.innerHTML = ""; // Wipe the table clean

        if(data.medicines && data.medicines.length > 0) {
            
            // 1. Trigger the CSV generation for ONLY 4 columns
            downloadCSV(data.medicines);

            // 2. Build the visual table for ONLY 4 columns
            data.medicines.forEach(med => {
                const row = `<tr>
                    <td style="padding: 10px; border: 1px solid #ccc;">${med.drug_name || 'N/A'}</td>
                    <td style="padding: 10px; border: 1px solid #ccc;">${med.batch_number || 'N/A'}</td>
                    <td style="padding: 10px; border: 1px solid #ccc;">${med.expiry_date || 'N/A'}</td>
                    <td style="padding: 10px; border: 1px solid #ccc;">${med.quantity || 0}</td>
                </tr>`;
                tableBody.innerHTML += row;
            });
            outputTable.style.display = "table"; 
        } else {
            status.innerText = "Status: Completed, but no medicine items could be identified.";
        }
    })
    .catch(err => {
        status.innerText = "Status: Error communicating with backend server.";
        status.style.color = "red";
        console.error("Fetch Execution Error:", err);
    });
}

// --- STRICT 4-COLUMN CSV GENERATOR ---
function downloadCSV(medicinesArray) {
    const headers = ["Drug Name", "Batch Number", "Expiry Date", "Quantity"];
    
    let csvContent = headers.join(",") + "\n";

    medicinesArray.forEach(med => {
        const row = [
            `"${med.drug_name || ''}"`,
            `"${med.batch_number || ''}"`,
            `"${med.expiry_date || ''}"`,
            `"${med.quantity || ''}"`
        ];
        csvContent += row.join(",") + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "scanned_medicines.csv"); 
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}