// owner/chatbot.js

// API KEY ANDA
const API_KEY_RAW = "AIzaSyAD589egqRaMtGo1TwunwAzoSfM6DbP7Bw"; 
const API_KEY = API_KEY_RAW.trim();

const systemInstruction = `
Kamu adalah asisten HR. Jawab HANYA dalam format JSON.
Format JSON:
1. Telat: {"action": "show_chart", "type": "bar", "metric": "total_telat", "label": "Jumlah Keterlambatan", "color": "#e74c3c"}
2. Rajin: {"action": "show_chart", "type": "bar", "metric": "total_hadir", "label": "Total Kehadiran", "color": "#27ae60"}
3. Jabatan: {"action": "show_chart", "type": "pie", "metric": "jabatan_count", "label": "Sebaran Jabatan", "color": ["#3498db", "#f1c40f", "#2ecc71", "#9b59b6"]}
4. Lainnya: {"action": "chat", "reply": "Jawaban teks..."}
`;

window.toggleChat = function() {
    document.getElementById('chatbot-container').classList.toggle('chatbot-closed');
    const icon = document.getElementById('chat-toggle-icon');
    icon.classList.toggle('fa-chevron-up');
    icon.classList.toggle('fa-chevron-down');
}

window.handleEnter = function(e) { if(e.key === 'Enter') window.sendMessage(); }

// --- VARIABEL CACHE MODEL ---
let cachedModelName = null;

// FUNGSI PENCARI MODEL OTOMATIS
async function findValidModel() {
    if (cachedModelName) return cachedModelName;

    console.log("Mencari model yang tersedia...");
    try {
        // 1. Minta daftar model ke Google
        const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`;
        const response = await fetch(listUrl);
        const data = await response.json();

        if (!data.models) throw new Error("API Key Valid tapi tidak ada akses model.");

        // 2. Cari model yang bisa 'generateContent'
        // Prioritaskan Flash -> Pro -> Apa saja
        let chosen = data.models.find(m => m.name.includes("gemini-1.5-flash"));
        if (!chosen) chosen = data.models.find(m => m.name.includes("gemini-pro"));
        if (!chosen) chosen = data.models.find(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent"));

        if (!chosen) throw new Error("Tidak ditemukan model Gemini yang cocok.");

        // Simpan nama model (contoh: 'models/gemini-1.5-flash-001')
        cachedModelName = chosen.name;
        console.log("Model ditemukan:", cachedModelName);
        return cachedModelName;

    } catch (err) {
        console.error("Gagal auto-detect:", err);
        return "models/gemini-pro"; // Fallback nekat
    }
}

window.sendMessage = async function() {
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if(!text) return;

    addMessage(text, 'user');
    input.value = '';

    const loadingId = 'loading-' + Date.now();
    addMessage('Sedang memproses...', 'bot', loadingId);

    try {
        // 1. CARI NAMA MODEL YANG BENAR DULU
        const modelName = await findValidModel(); 
        // Note: modelName dari API sudah mengandung awalan "models/" jadi tidak perlu ditulis lagi di URL
        
        // Hapus "models/" jika ada double di URL nanti, tapi biasanya URL butuh bersih
        // API URL structure: .../v1beta/{model_name}:generateContent
        // Jika modelName = "models/gemini-1.5-flash", maka URL aman.
        
        const url = `https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent?key=${API_KEY}`;

        // 2. KIRIM PESAN
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: `${systemInstruction}\n\nUser: ${text}\nJSON Output:` }] }]
            })
        });

        const data = await response.json();

        // Cek Error Google
        if (!response.ok) {
            throw new Error(data.error?.message || `Error ${response.status}`);
        }

        const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!textResult) throw new Error("Bot tidak menjawab.");

        // Bersihkan JSON
        const cleanJson = textResult.replace(/```json|```/g, '').trim();
        let intent;
        try {
            intent = JSON.parse(cleanJson);
        } catch (e) {
            intent = { action: "chat", reply: textResult };
        }
        
        const loadEl = document.getElementById(loadingId);
        if(loadEl) loadEl.remove();

        if (intent.action === 'show_chart') {
            await executeCommand(intent);
        } else {
            addMessage(intent.reply, 'bot');
        }

    } catch (err) {
        const loadEl = document.getElementById(loadingId);
        if(loadEl) loadEl.remove();
        addMessage("⚠️ Error: " + err.message, 'bot');
    }
}

function addMessage(text, sender, id=null) {
    const body = document.getElementById('chat-body');
    const div = document.createElement('div');
    div.className = sender === 'user' ? 'user-message' : 'bot-message';
    if(id) div.id = id;
    div.innerHTML = text; // Pakai innerHTML biar bisa bold/break
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
}

async function executeCommand(cmd) {
    if (!window._supabase) return addMessage("Database error.", 'bot');
    const { data, error } = await window._supabase.from('view_rekap_absensi').select('*');
    
    if (error || !data || data.length === 0) return addMessage("Gagal ambil data atau data kosong.", 'bot');

    let labels = [], values = [];
    if (cmd.metric === 'jabatan_count') {
        const map = {};
        data.forEach(d => { map[d.nama_jabatan || 'Lain'] = (map[d.nama_jabatan || 'Lain'] || 0) + 1; });
        labels = Object.keys(map); values = Object.values(map);
    } else {
        data.sort((a, b) => (b[cmd.metric]||0) - (a[cmd.metric]||0));
        const top5 = data.slice(0, 5);
        labels = top5.map(d => d.nama_lengkap); values = top5.map(d => d[cmd.metric]||0);
    }
    
    addMessage(`Grafik: ${cmd.label}`, 'bot');
    renderChart(cmd.type, labels, values, cmd.label, cmd.color);
}

let chartInstance = null;
function renderChart(type, labels, data, labelStr, color) {
    const wrapper = document.getElementById('chart-wrapper');
    wrapper.style.display = 'block';
    document.getElementById('chat-body').appendChild(wrapper);
    const ctx = document.getElementById('resultChart').getContext('2d');
    if (chartInstance) chartInstance.destroy();
    
    const safeType = (type === 'pie' || type === 'bar') ? type : 'bar';
    chartInstance = new Chart(ctx, {
        type: safeType, 
        data: { labels: labels, datasets: [{ label: labelStr, data: data, backgroundColor: color }] },
        options: { responsive: true }
    });
}