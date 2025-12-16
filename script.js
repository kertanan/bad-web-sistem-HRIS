// --- KONFIGURASI SUPABASE ---
const SUPABASE_URL = 'https://nbxhhqtjmenfckktbqmw.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ieGhocXRqbWVuZmNra3RicW13Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMzNzY4MTUsImV4cCI6MjA3ODk1MjgxNX0.JWaDKzRpVOLj_BbwuqBVvZR4RDnMpRA4nRbiXwBDcmw';

// Gunakan nama variabel '_supabase' secara konsisten
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// --- CEK LOGIN SAAT LOAD ---
document.addEventListener('DOMContentLoaded', () => {
    const userRaw = localStorage.getItem('onetree_user');
    if (!userRaw) {
        window.location.href = 'index.html'; 
        return;
    }
    
    const user = JSON.parse(userRaw);
    
    // Tampilkan Nama
    const nameEl = document.getElementById('user-name'); // Pastikan ID ini ada di HTML, atau 'nama-user'
    if(nameEl) nameEl.innerText = user.nama_lengkap;
    
    // Jika tidak ketemu 'user-name', coba cari 'nama-user' (sesuai dashboard.html Anda)
    const nameEl2 = document.getElementById('nama-user');
    if(nameEl2) nameEl2.innerText = user.nama_lengkap.split(' ')[0];

    // Jalankan Fungsi Load Data
    loadRiwayatUser();
});

// --- FUNGSI LOAD RIWAYAT ---
async function loadRiwayatUser() {
    // Ambil user dari LocalStorage langsung di sini agar aman
    const userRaw = localStorage.getItem('onetree_user');
    if (!userRaw) return;
    const user = JSON.parse(userRaw);

    const tbody = document.getElementById('row-riwayat');
    if(!tbody) return; 

    tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px; color:#888;">Memuat data...</td></tr>';

    try {
        // 1. Ambil Data CUTI (Gunakan variabel _supabase)
        const { data: cuti, error: errCuti } = await _supabase
            .from('form_pengajuan_cuti')
            .select('*')
            .eq('id_karyawan', user.id_karyawan)
            .order('id_pengajuan_cuti', { ascending: false })
            .limit(3);

        if (errCuti) throw errCuti;

        // 2. Ambil Data LEMBUR (Gunakan variabel _supabase)
        const { data: lembur, error: errLembur } = await _supabase
            .from('form_pengajuan_lembur')
            .select('*')
            .eq('id_karyawan', user.id_karyawan)
            .order('id_pengajuan_lembur', { ascending: false })
            .limit(3);

        if (errLembur) throw errLembur;

        let gabungan = [];

        // Gabung Data
        if(cuti) cuti.forEach(c => gabungan.push({
            tgl: c.tanggal_mulai, 
            jenis: 'Cuti', 
            status: c.status_cuti,
            sortKey: c.id_pengajuan_cuti // Pakai ID untuk sorting
        }));

        if(lembur) lembur.forEach(l => gabungan.push({
            tgl: l.tanggal_lembur, // Pastikan nama kolom benar (tanggal_lembur)
            jenis: 'Lembur', 
            status: l.status_lembur,
            sortKey: l.id_pengajuan_lembur
        }));

        // Jika data kosong
        if(gabungan.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px; color:#999;">Belum ada riwayat.</td></tr>';
            return;
        }

        // Sortir Manual (Terbaru diatas berdasarkan ID)
        gabungan.sort((a, b) => b.sortKey - a.sortKey);

        // Render ke Tabel
        tbody.innerHTML = '';
        gabungan.forEach(item => {
            let bg = '#fff3cd'; let color = '#856404'; let textStatus = 'Menunggu';

            if(item.status === 'Approved') {
                bg = '#d4edda'; color = '#155724'; textStatus = 'Disetujui';
            } else if(item.status === 'Rejected') {
                bg = '#f8d7da'; color = '#721c24'; textStatus = 'Ditolak';
            }

            tbody.innerHTML += `
                <tr>
                    <td><div style="font-weight:bold; color:#333;">${item.tgl}</div></td>
                    <td>${item.jenis}</td>
                    <td><span class="badge-status" style="background:${bg}; color:${color};">${textStatus}</span></td>
                </tr>
            `;
        });

    } catch (err) {
        console.error("Gagal load riwayat:", err);
        tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:red; font-size:11px;">Error: ${err.message}</td></tr>`;
    }
    
}