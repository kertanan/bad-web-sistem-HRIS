// FILE: gaji/script.js

const SUPABASE_URL = 'https://nbxhhqtjmenfckktbqmw.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ieGhocXRqbWVuZmNra3RicW13Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMzNzY4MTUsImV4cCI6MjA3ODk1MjgxNX0.JWaDKzRpVOLj_BbwuqBVvZR4RDnMpRA4nRbiXwBDcmw';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const formatRp = (n) => "Rp " + Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// --- KONFIGURASI BARU (SESUAI REVISI OWNER) ---
const UMR_KARAWANG = 5257834; // Gaji Pokok
const POT_BPJS = 110000;      // BPJS Mandiri
const TUNJ_MAKAN = 16500;     // Harian
const TUNJ_TRANS_1 = 5000;    // Harian
const TUNJ_TRANS_FLAT = 7500; // Harian (Setiap datang)
const TOTAL_TUNJ_HARIAN = TUNJ_MAKAN + TUNJ_TRANS_1 + TUNJ_TRANS_FLAT; // Rp 29.000/hari

async function loadGaji() {
    try {
        const userRaw = localStorage.getItem('onetree_user');
        if (!userRaw) { window.location.href = '../index.html'; return; }
        const user = JSON.parse(userRaw);

        // Update Tanggal
        const now = new Date();
        document.getElementById('periode-gaji').innerText = now.toLocaleString('id-ID', { month: 'long', year: 'numeric' });

        // 1. AMBIL DATA KARYAWAN & JABATAN
        const { data: dataKaryawan, error } = await _supabase
            .from('karyawan')
            .select(`nama_lengkap, status_pernikahan, jabatan (nama_jabatan)`)
            .eq('id_karyawan', user.id_karyawan)
            .single();

        if (error || !dataKaryawan) throw new Error("Gagal load data.");

        // 2. HITUNG KEHADIRAN (Untuk Tunjangan Harian)
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        const { data: absensi } = await _supabase
            .from('absensi')
            .select('status_kehadiran')
            .eq('id_karyawan', user.id_karyawan)
            .gte('tanggal_absensi', startOfMonth);

        const jumlahHadir = absensi ? absensi.length : 0; 
        const telatCount = absensi ? absensi.filter(x => x.status_kehadiran === 'Terlambat').length : 0;

        // 3. HITUNG LEMBUR (Jam Mati / Flat)
        const { data: lembur } = await _supabase
            .from('form_pengajuan_lembur')
            .select('jam_mulai, jam_selesai')
            .eq('id_karyawan', user.id_karyawan)
            .eq('status_lembur', 'Approved')
            .gte('tanggal_lembur', startOfMonth);

        let totalJamLembur = 0;
        if(lembur) {
            lembur.forEach(l => {
                const [h1, m1] = l.jam_mulai.split(':').map(Number);
                const [h2, m2] = l.jam_selesai.split(':').map(Number);
                let durasi = (h2 + m2/60) - (h1 + m1/60);
                if (durasi < 0) durasi += 24;
                totalJamLembur += durasi;
            });
        }

        // === A. HITUNG KOMPONEN PENDAPATAN ===
        
        // 1. Gaji Pokok (UMR Karawang)
        const gajiPokok = UMR_KARAWANG; 

        // 2. Tunjangan Jabatan (Leader dpt 50k, Staff 0)
        let tunjJabatan = 0;
        const namaJabatan = dataKaryawan.jabatan?.nama_jabatan || '';
        if (namaJabatan.toLowerCase().includes('leader') || namaJabatan.toLowerCase().includes('kepala')) {
            tunjJabatan = 50000;
        }

        // 3. Tunjangan Kehadiran (Hangus kalau gak masuk)
        const tunjKehadiran = jumlahHadir * TOTAL_TUNJ_HARIAN;

        // 4. Lembur (Rumus Jam Mati: 1/173 x Gapok x Jam)
        const rateLembur = Math.floor(gajiPokok / 173);
        const uangLembur = Math.floor(totalJamLembur * rateLembur);

        const gajiBruto = gajiPokok + tunjJabatan + tunjKehadiran + uangLembur;

        // === B. RENDER PENDAPATAN ===
        document.getElementById('nama-karyawan').innerText = dataKaryawan.nama_lengkap;
        document.getElementById('nama-jabatan').innerText = namaJabatan;
        document.getElementById('gaji-pokok').innerText = formatRp(gajiPokok);

        let htmlTunjangan = '';
        htmlTunjangan += `<div class="rincian-row"><span>Tunj. Jabatan (${namaJabatan})</span><span>${formatRp(tunjJabatan)}</span></div>`;
        htmlTunjangan += `<div class="rincian-row"><span>Tunj. Hadir (${jumlahHadir} hari x ${formatRp(TOTAL_TUNJ_HARIAN)})</span><span>${formatRp(tunjKehadiran)}</span></div>`;
        htmlTunjangan += `<div class="rincian-row"><span>Lembur (${totalJamLembur.toFixed(1)} jam)</span><span>${formatRp(uangLembur)}</span></div>`;
        
        document.getElementById('list-tunjangan').innerHTML = htmlTunjangan;

        // === C. HITUNG POTONGAN ===
        
        // 1. BPJS Mandiri
        const potBPJS = POT_BPJS;

        // 2. Denda Terlambat (Opsional, jika masih berlaku)
        const DENDA_PER_TELAT = 0; // Set 0 jika tidak ada request denda, atau sesuaikan
        const totalDenda = telatCount * DENDA_PER_TELAT;

        // 3. PPh 21 (Metode TER - Tarif Efektif Rata-rata Sederhana untuk estimasi)
        // Kita pakai asumsi TER A (PTKP TK/0) untuk simplifikasi tampilan di HP
        let pajak = 0;
        if(gajiBruto > 5400000) { 
             pajak = gajiBruto * 0.0025; // Estimasi sangat kasar 0.25% - 0.5% untuk gaji UMR
        }

        // === D. RENDER POTONGAN & FINAL ===
        const listPotongan = document.getElementById('list-potongan');
        let htmlPotongan = '';
        
        htmlPotongan += `<div class="rincian-row"><span>BPJS Kesehatan (Mandiri)</span><span class="text-red">- ${formatRp(potBPJS)}</span></div>`;
        if (pajak > 0) htmlPotongan += `<div class="rincian-row"><span>Est. PPh 21</span><span class="text-red">- ${formatRp(pajak)}</span></div>`;
        
        listPotongan.innerHTML = htmlPotongan;

        const totalPotongan = potBPJS + pajak + totalDenda;
        const thp = gajiBruto - totalPotongan;

        document.getElementById('total-gaji').innerText = formatRp(thp);
        document.getElementById('total-bawah').innerText = formatRp(thp);

        // Info Tambahan
        document.getElementById('info-telat').innerText = `${telatCount} kali`;
        document.getElementById('potongan-telat').innerText = `- ${formatRp(totalDenda)}`;

    } catch (err) {
        console.error(err);
    }
}

loadGaji();