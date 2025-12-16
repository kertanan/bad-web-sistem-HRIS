// --- KONFIGURASI SUPABASE ---
const SUPABASE_URL = 'https://nbxhhqtjmenfckktbqmw.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ieGhocXRqbWVuZmNra3RicW13Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMzNzY4MTUsImV4cCI6MjA3ODk1MjgxNX0.JWaDKzRpVOLj_BbwuqBVvZR4RDnMpRA4nRbiXwBDcmw';

// PERBAIKAN: Ganti nama variabel jadi '_supabase' agar tidak bentrok dengan library
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let sessionUser = null;
let sisaCutiGlobal = 12; // Default jika database belum siap

// === 1. FUNGSI LOAD DATA (INIT) ===
async function initPage() {
    try {
        console.log("Mencoba memuat data...");

        // 1. Cek Login LocalStorage
        const userRaw = localStorage.getItem('onetree_user');
        if (!userRaw) {
            console.warn("User belum login, redirecting...");
            window.location.href = '../index.html';
            return;
        }
        sessionUser = JSON.parse(userRaw);

        // 2. Tampilkan Nama Langsung (Biar tidak stuck loading)
        document.getElementById('display-nama').innerText = sessionUser.nama_lengkap || "Karyawan";

        // 3. Cek Jatah Cuti dari Database
        // Kita coba ambil dari tabel 'saldo_cuti' dulu, kalau gagal, pakai default
        try {
            const { data: saldo, error } = await _supabase
                .from('saldo_cuti')
                .select('*')
                .eq('id_karyawan', sessionUser.id_karyawan)
                .maybeSingle(); // Pakai maybeSingle biar gak error merah kalau kosong

            if (saldo) {
                sisaCutiGlobal = saldo.jatah_tahunan - saldo.sudah_terpakai;
            } else {
                console.log("Data saldo belum ada, menggunakan default 12 hari.");
                sisaCutiGlobal = 12;
            }
        } catch (dbErr) {
            console.warn("Gagal connect DB saldo, pakai mode offline:", dbErr);
            sisaCutiGlobal = 12;
        }

        // 4. Update Tampilan Sisa Cuti
        document.getElementById('sisa-cuti-angka').innerText = sisaCutiGlobal;

    } catch (err) {
        console.error("Critical Error:", err);
        alert("Terjadi kesalahan sistem: " + err.message);
    }
}

// Jalankan Fungsi
initPage();


// === 2. FUNGSI TOMBOL SIMPAN ===
async function kirimPengajuan() {
    const btn = document.getElementById('btn-kirim');
    const tglMulai = document.getElementById('tgl_mulai').value;
    const tglSelesai = document.getElementById('tgl_selesai').value;
    const keterangan = document.getElementById('keterangan').value;

    // Validasi Form
    if (!tglMulai || !tglSelesai || !keterangan) {
        Swal.fire('Data Belum Lengkap', 'Mohon isi tanggal dan alasan cuti.', 'warning');
        return;
    }

    // Validasi Tanggal
    if (new Date(tglSelesai) < new Date(tglMulai)) {
        Swal.fire('Tanggal Salah', 'Tanggal selesai tidak boleh lebih awal dari mulai.', 'error');
        return;
    }

    // Validasi Sisa Cuti
    const diffTime = Math.abs(new Date(tglSelesai) - new Date(tglMulai));
    const durasi = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    if (durasi > sisaCutiGlobal) {
        Swal.fire('Jatah Kurang', `Anda mengajukan ${durasi} hari, sisa cuti cuma ${sisaCutiGlobal} hari.`, 'error');
        return;
    }

    // Proses Kirim
    btn.innerText = 'Mengirim...';
    btn.disabled = true;

    try {
        const payload = {
            id_karyawan: sessionUser.id_karyawan,
            id_master_cuti: 1, 
            tanggal_mulai: tglMulai,
            tanggal_selesai: tglSelesai,
            deskripsi_cuti: keterangan,
            status_cuti: 'Pending',
            tanggal_pengajuan: new Date().toISOString()
        };

        const { error } = await _supabase
            .from('form_pengajuan_cuti')
            .insert(payload);

        if (error) throw error;

        Swal.fire('Berhasil!', 'Pengajuan cuti terkirim.', 'success').then(() => {
            window.location.href = '../dashboard.html';
        });

    } catch (err) {
        console.error("Gagal Save:", err);
        
        // Cek jika errornya karena tabel belum ada
        let pesan = err.message;
        if(pesan.includes("relation") && pesan.includes("does not exist")) {
            pesan = "Tabel database belum dibuat. Harap hubungi Admin.";
        }

        Swal.fire('Gagal Menyimpan', pesan, 'error');
        btn.innerText = 'Ajukan Cuti';
        btn.disabled = false;
    }
}