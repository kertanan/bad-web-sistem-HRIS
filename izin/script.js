// --- KONFIGURASI SUPABASE ---
const SUPABASE_URL = 'https://nbxhhqtjmenfckktbqmw.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ieGhocXRqbWVuZmNra3RicW13Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMzNzY4MTUsImV4cCI6MjA3ODk1MjgxNX0.JWaDKzRpVOLj_BbwuqBVvZR4RDnMpRA4nRbiXwBDcmw';

// FIX: Ganti nama variabel agar tidak bentrok
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let sessionUser = null;

// 1. INIT PAGE
async function initPage() {
    const userRaw = localStorage.getItem('onetree_user');
    if (!userRaw) {
        window.location.href = '../index.html';
        return;
    }
    sessionUser = JSON.parse(userRaw);
    document.getElementById('display-nama').innerText = sessionUser.nama_lengkap;
}
initPage();

// 2. FUNGSI GANTI TAMPILAN (Jika Lembur dipilih, muncul jam)
function cekTipe() {
    const tipe = document.getElementById('tipe').value;
    const areaJam = document.getElementById('area-jam-lembur');
    
    if (tipe === 'Lembur') {
        areaJam.style.display = 'flex'; // Munculkan jam
    } else {
        areaJam.style.display = 'none'; // Sembunyikan jam
    }
}

// 3. LOGIKA VALIDASI MAX 4 KALI SEBULAN
// --- FUNGSI BARU: HITUNG DURASI JAM (Helper) ---
function hitungDurasiJam(start, end) {
    // Format input jam dari form adalah "HH:mm"
    const [h1, m1] = start.split(':').map(Number);
    const [h2, m2] = end.split(':').map(Number);
    
    // Ubah ke total menit
    const totalMenit1 = (h1 * 60) + m1;
    const totalMenit2 = (h2 * 60) + m2;
    
    let selisihMenit = totalMenit2 - totalMenit1;
    
    // Jika hasilnya minus (misal lembur lintas hari 23:00 s/d 02:00), tambah 24 jam
    if (selisihMenit < 0) {
        selisihMenit += (24 * 60); 
    }

    // Kembalikan dalam satuan Jam (misal 150 menit = 2.5 jam)
    return selisihMenit / 60;
}

// --- FUNGSI BARU: CEK LIMIT TOTAL 250 JAM ---
async function cekLimitLembur(idKaryawan, jamMulaiBaru, jamSelesaiBaru) {
    const now = new Date();
    const awalBulan = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const akhirBulan = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

    // 1. Ambil SEMUA data lembur bulan ini
    const { data: listLembur, error } = await _supabase
        .from('form_pengajuan_lembur')
        .select('jam_mulai, jam_selesai')
        .eq('id_karyawan', idKaryawan)
        .gte('tanggal_lembur', awalBulan)
        .lte('tanggal_lembur', akhirBulan);

    if (error) throw error;

    // 2. Hitung total jam yang SUDAH diambil
    let totalJamTerpakai = 0;
    if (listLembur) {
        listLembur.forEach(l => {
            totalJamTerpakai += hitungDurasiJam(l.jam_mulai, l.jam_selesai);
        });
    }

    // 3. Hitung durasi pengajuan BARU
    const durasiBaru = hitungDurasiJam(jamMulaiBaru, jamSelesaiBaru);
    const totalNanti = totalJamTerpakai + durasiBaru;

    console.log(`Terpakai: ${totalJamTerpakai} jam, Baru: ${durasiBaru} jam, Total: ${totalNanti} jam`);

    // 4. Validasi Batas 250 Jam
    if (totalNanti > 250) {
        return {
            boleh: false,
            pesan: `Batas lembur 250 jam/bulan terlampaui. Total saat ini: ${totalJamTerpakai} jam.`
        };
    }

    return { boleh: true };
}

// 4. FUNGSI KIRIM DATA
async function kirimPengajuan() {
    const tipe = document.getElementById('tipe').value;
    const tgl = document.getElementById('tgl_mulai').value;
    const ket = document.getElementById('keterangan').value;
    const jamMulai = document.getElementById('jam_mulai').value;
    const jamSelesai = document.getElementById('jam_selesai').value;
    const btn = document.getElementById('btn-submit');

    if (!tgl || !ket) {
        Swal.fire('Data Kurang', 'Tanggal dan Keterangan wajib diisi.', 'warning');
        return;
    }

    btn.innerHTML = 'Memproses...';
    btn.disabled = true;

    try {
        // --- A. JIKA LEMBUR ---
      // --- A. JIKA LEMBUR ---
        if (tipe === 'Lembur') {
            
            // Validasi jam wajib diisi
            if (!jamMulai || !jamSelesai) {
                throw new Error("Jam mulai dan selesai wajib diisi.");
            }

            // CEK LIMIT 250 JAM (Panggil fungsi baru dengan parameter jam)
            const hasilCek = await cekLimitLembur(sessionUser.id_karyawan, jamMulai, jamSelesai);
            
            if (!hasilCek.boleh) {
                // Jika over limit, stop dan tampilkan pesan error
                throw new Error(hasilCek.pesan);
            }

            // Simpan ke tabel Lembur
            const { error } = await _supabase
                .from('form_pengajuan_lembur')
                .insert({
                    id_karyawan: sessionUser.id_karyawan,
                    tanggal_lembur: tgl,
                    jam_mulai: jamMulai,
                    jam_selesai: jamSelesai,
                    keterangan: ket,
                    status_lembur: 'Pending'
                });
            if (error) throw error;

        }
        // --- B. JIKA SAKIT / IZIN ---
        else {
            // Mapping ID Master Cuti (Sesuai database Anda: 1=Tahunan, 2=Sakit, 3=Izin)
            let idMaster = 3; 
            if (tipe === 'Sakit') idMaster = 2; // ID 2 = Sakit

            // Simpan ke tabel Cuti/Izin
            const { error } = await _supabase
                .from('form_pengajuan_cuti')
                .insert({
                    id_karyawan: sessionUser.id_karyawan,
                    id_master_cuti: idMaster,
                    tanggal_mulai: tgl,
                    tanggal_selesai: tgl, // Anggap 1 hari
                    deskripsi_cuti: ket,
                    status_cuti: 'Pending',
                    tanggal_pengajuan: new Date().toISOString()
                });
            if (error) throw error;
        }

        // --- SUKSES ---
        Swal.fire({
            title: 'Berhasil!',
            text: 'Pengajuan telah dikirim.',
            icon: 'success',
            confirmButtonColor: '#c0392b'
        }).then(() => {
            window.location.href = '../dashboard.html';
        });

    } catch (err) {
        console.error(err);
        Swal.fire('Gagal', err.message, 'error');
        btn.innerHTML = 'Kirim Pengajuan';
        btn.disabled = false;
    }
}