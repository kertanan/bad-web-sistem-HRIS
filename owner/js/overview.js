window.loadStats = async function() {
    try {
        const { count: countCuti } = await window._supabase
            .from('form_pengajuan_cuti').select('*', { count: 'exact', head: true }).eq('status_cuti', 'Pending');
        
        const { count: countLembur } = await window._supabase
            .from('form_pengajuan_lembur').select('*', { count: 'exact', head: true }).eq('status_lembur', 'Pending');
        
        const { count: countKaryawan } = await window._supabase
            .from('karyawan').select('*', { count: 'exact', head: true });

        // Update UI
        if(document.getElementById('count-izin')) document.getElementById('count-izin').innerText = countCuti || 0;
        if(document.getElementById('count-lembur')) document.getElementById('count-lembur').innerText = countLembur || 0;
        if(document.getElementById('count-karyawan')) document.getElementById('count-karyawan').innerText = countKaryawan || 0;

        await window.loadOverviewLog(); 
        await window.loadOverviewGaji12Kolom();

    } catch (err) {
        console.error("Gagal load statistik:", err);
    }
};

window.loadOverviewLog = async function() {
    const tableBody = document.getElementById('overview-log-row');
    if(!tableBody) return; 

    tableBody.innerHTML = '<tr><td colspan="6" class="text-center">Memuat data...</td></tr>';

    try {
        const { data: cuti } = await window._supabase.from('form_pengajuan_cuti')
            .select('*, karyawan(nama_lengkap), master_cuti(nama_cuti)')
            .order('id_pengajuan_cuti', { ascending: false }).limit(5);

        const { data: lembur } = await window._supabase.from('form_pengajuan_lembur')
            .select('*, karyawan(nama_lengkap)')
            .order('id_pengajuan_lembur', { ascending: false }).limit(5);

        let gabungan = [];

        if(cuti) cuti.forEach(c => {
            gabungan.push({
                tgl: c.tanggal_mulai,
                nama: c.karyawan?.nama_lengkap || '-',
                tipe: c.master_cuti?.nama_cuti || 'Izin',
                waktu: c.tanggal_mulai,
                ket: c.deskripsi_cuti,
                status: c.status_cuti
            });
        });

        if(lembur) lembur.forEach(l => {
            gabungan.push({
                tgl: l.tanggal_lembur,
                nama: l.karyawan?.nama_lengkap || '-',
                tipe: 'Lembur',
                waktu: `${l.jam_mulai} - ${l.jam_selesai}`,
                ket: l.keterangan,
                status: l.status_lembur
            });
        });

        gabungan.sort((a, b) => new Date(b.tgl) - new Date(a.tgl));

        tableBody.innerHTML = '';
        if(gabungan.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center">Belum ada aktivitas.</td></tr>';
        } else {
            gabungan.forEach(item => {
                let color = '#d97706';
                if(item.status === 'Approved') color = 'green';
                if(item.status === 'Rejected') color = 'red';

                tableBody.innerHTML += `
                    <tr>
                        <td>${item.tgl}</td>
                        <td><b>${item.nama}</b></td>
                        <td><span style="background:#f1f5f9; padding:2px 6px; border-radius:4px; font-size:11px;">${item.tipe}</span></td>
                        <td>${item.waktu}</td>
                        <td>${item.ket}</td>
                        <td style="color:${color}; font-weight:bold;">${item.status}</td>
                    </tr>`;
            });
        }
    } catch (err) { console.error(err); }
};

window.loadOverviewGaji12Kolom = async function() {
    const tableBody = document.getElementById('overview-gaji-row');
    if(!tableBody) return;
    
    tableBody.innerHTML = '<tr><td colspan="12" class="text-center">Menghitung...</td></tr>';

    try {
        const { data: karyawan } = await window._supabase.from('karyawan').select('*, jabatan(nama_jabatan, gaji_pokok)');
        
        const { data: lemburApproved } = await window._supabase
            .from('form_pengajuan_lembur')
            .select('id_karyawan, jam_mulai, jam_selesai')
            .eq('status_lembur', 'Approved');

        if (!karyawan) return;

        tableBody.innerHTML = '';
        
        karyawan.forEach((k, index) => {
            const gapok = k.jabatan ? k.jabatan.gaji_pokok : 0;
            
            let totalJamLembur = 0;
            const lemburUser = lemburApproved ? lemburApproved.filter(l => l.id_karyawan === k.id_karyawan) : [];
            
            lemburUser.forEach(l => {
                const [h1, m1] = l.jam_mulai.split(':').map(Number);
                const [h2, m2] = l.jam_selesai.split(':').map(Number);
                let durasi = (h2 + m2/60) - (h1 + m1/60);
                if (durasi < 0) durasi += 24;
                totalJamLembur += durasi;
            });
            totalJamLembur = Math.round(totalJamLembur * 10) / 10;

            const RATE_LEMBUR = 20000; 
            const uangLembur = totalJamLembur * RATE_LEMBUR;
            const potongan = 0; 
            const totalTHP = gapok + uangLembur - potongan;

            tableBody.innerHTML += `
                <tr>
                    <td>${index + 1}</td>
                    <td><b>${k.nama_lengkap}</b></td>
                    <td>${k.jabatan?.nama_jabatan || '-'}</td>
                    <td>Rp ${gapok.toLocaleString()}</td>
                    <td class="text-center">20</td>
                    <td class="text-center">0</td>
                    <td class="text-center">0</td>
                    <td class="text-center" style="background:#f0fdf4; font-weight:bold;">${totalJamLembur}</td>
                    <td style="background:#f0fdf4; color:green;">Rp ${uangLembur.toLocaleString()}</td>
                    <td style="color:red;">Rp ${potongan.toLocaleString()}</td>
                    <td style="color:green; font-weight:bold;">Rp ${totalTHP.toLocaleString()}</td>
                    <td>Draft</td>
                </tr>
            `;
        });

    } catch (err) { console.error(err); }
};