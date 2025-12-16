const SUPABASE_URL = 'https://nbxhhqtjmenfckktbqmw.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ieGhocXRqbWVuZmNra3RicW13Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMzNzY4MTUsImV4cCI6MjA3ODk1MjgxNX0.JWaDKzRpVOLj_BbwuqBVvZR4RDnMpRA4nRbiXwBDcmw';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

async function loadRiwayat() {
    const userRaw = localStorage.getItem('onetree_user');
    if (!userRaw) { window.location.href = '../index.html'; return; }
    const user = JSON.parse(userRaw);

    try {
        // Ambil Data Absensi Bulan Ini
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

        const { data: listAbsen, error } = await _supabase
            .from('absensi')
            .select('*')
            .eq('id_karyawan', user.id_karyawan)
            .gte('tanggal_absensi', startOfMonth)
            .lte('tanggal_absensi', endOfMonth)
            .order('tanggal_absensi', { ascending: false });

        if (error) throw error;

        // Hitung Skor
        const totalMasuk = listAbsen.length;
        const totalTelat = listAbsen.filter(a => a.status_kehadiran === 'Terlambat').length;
        const totalTepat = totalMasuk - totalTelat;
        
        let skor = 100;
        if (totalMasuk > 0) {
            skor = Math.round((totalTepat / totalMasuk) * 100);
        }

        // Tampilkan ke Layar
        document.getElementById('score-val').innerText = `${skor}%`;
        document.getElementById('count-ontime').innerText = totalTepat;
        document.getElementById('count-late').innerText = totalTelat;

        // Render List
        const listContainer = document.getElementById('history-list');
        listContainer.innerHTML = '';

        if (totalMasuk === 0) {
            listContainer.innerHTML = '<div style="text-align:center; padding:20px; color:#999;">Belum ada data bulan ini.</div>';
        } else {
            listAbsen.forEach(item => {
                const jamMasuk = item.jam_masuk ? item.jam_masuk.split('T')[1].substring(0, 5) : '-';
                const jamPulang = item.jam_pulang ? item.jam_pulang.split('T')[1].substring(0, 5) : '--:--';
                const isLate = item.status_kehadiran === 'Terlambat';
                
                listContainer.innerHTML += `
                <div class="history-card ${isLate ? 'late' : 'ontime'}">
                    <div class="card-left">
                        <h4>${new Date(item.tanggal_absensi).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</h4>
                        <p>In: <b>${jamMasuk}</b> • Out: <b>${jamPulang}</b></p>
                    </div>
                    <div class="card-right">
                        <span class="badge ${isLate ? 'late' : 'ontime'}">${item.status_kehadiran}</span>
                    </div>
                </div>`;
            });
        }
    } catch (err) {
        console.error(err);
    }
}
loadRiwayat();