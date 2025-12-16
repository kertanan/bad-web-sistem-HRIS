// 1. LOAD TABEL GAJI
// FILE: owner/js/payroll.js

// --- KONFIGURASI SAMA DENGAN STAFF ---
const UMR_KARAWANG = 5257834;
const TUNJ_HARIAN_TOTAL = 29000; // (16.5 + 5 + 7.5)
const BPJS_MANDIRI = 110000;

window.loadGajiData = async function() {
    const listGaji = document.getElementById('list-gaji');
    if (!listGaji) return;

    listGaji.innerHTML = '<tr><td colspan="7" class="text-center">Menghitung kalkulasi UMR Karawang...</td></tr>';

    try {
        const periode = window.getPeriodeIni(); 

        // 1. Ambil Data Karyawan
        const { data: karyawan } = await window._supabase
            .from('karyawan')
            .select('*, jabatan(nama_jabatan)');

        // 2. Cek Status Approval
        const { data: riwayat } = await window._supabase
            .from('riwayat_gaji')
            .select('id, id_karyawan, status, total_thp')
            .eq('periode', periode);

        // 3. Ambil Lembur Approved
        const { data: lemburApproved } = await window._supabase
            .from('form_pengajuan_lembur')
            .select('*')
            .eq('status_lembur', 'Approved');

        // 4. Ambil Absensi (Untuk hitung tunjangan harian)
        // Asumsi periode bulan ini
        const now = new Date();
        const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        const { data: absensiList } = await window._supabase
            .from('absensi')
            .select('id_karyawan')
            .gte('tanggal_absensi', startMonth);

        listGaji.innerHTML = '';
        
        if (karyawan) {
            karyawan.forEach(k => {
                const history = riwayat ? riwayat.find(r => r.id_karyawan === k.id_karyawan) : null;
                const isApproved = history && history.status === 'Approved';

                // --- KALKULASI GAJI (SAMA DENGAN STAFF) ---
                const gapok = UMR_KARAWANG;
                
                // Tunjangan Jabatan
                let tunjJabatan = 0;
                const role = k.jabatan ? k.jabatan.nama_jabatan.toLowerCase() : '';
                if(role.includes('leader') || role.includes('kepala')) tunjJabatan = 50000;

                // Tunjangan Kehadiran (Variable)
                const hadirCount = absensiList ? absensiList.filter(a => a.id_karyawan === k.id_karyawan).length : 0;
                const tunjKehadiran = hadirCount * TUNJ_HARIAN_TOTAL;

                // Lembur (Jam Mati)
                let jamLembur = 0;
                const lemburUser = lemburApproved ? lemburApproved.filter(l => l.id_karyawan === k.id_karyawan) : [];
                lemburUser.forEach(l => {
                    const [h1, m1] = l.jam_mulai.split(':').map(Number);
                    const [h2, m2] = l.jam_selesai.split(':').map(Number);
                    let dur = (h2 + m2/60) - (h1 + m1/60);
                    if (dur < 0) dur += 24;
                    jamLembur += dur;
                });
                
                const rateLembur = Math.floor(gapok / 173);
                const uangLembur = Math.floor(jamLembur * rateLembur);

                // Total
                const bruto = gapok + tunjJabatan + tunjKehadiran + uangLembur;
                const potongan = BPJS_MANDIRI; // Pajak diabaikan dulu utk view ringkas table
                const thpCalc = bruto - potongan;

                // Tampilan
                let displayGaji = isApproved ? history.total_thp : thpCalc;
                let statusBadge = isApproved ? 
                    `<span style="background:#d1fae5; color:#065f46; padding:5px 10px; border-radius:10px; font-size:12px;">✔ Approved</span>` : 
                    `<span style="background:#f3f4f6; color:#666; padding:5px 10px; border-radius:10px; font-size:12px;">Draft</span>`;

                // Action Buttons (Tetap sama)
                let actions = '';
                if(isApproved) {
                    actions = `<button onclick="batalkanApproval('${history.id}')" style="color:red; border:none; background:none; cursor:pointer;">Batal</button>`;
                } else {
                    actions = `<button onclick="approveSatuUser(${k.id_karyawan}, ${displayGaji})" style="background:#27ae60; color:white; border:none; padding:5px 10px; border-radius:5px;">Approve</button>`;
                }

                listGaji.innerHTML += `
                    <tr>
                        <td><b>${k.nama_lengkap}</b><br><small style="color:#888">${k.jabatan?.nama_jabatan}</small></td>
                        <td>${hadirCount} Hari</td>
                        <td>${jamLembur.toFixed(1)} Jam</td>
                        <td style="color:red">- Rp ${BPJS_MANDIRI.toLocaleString()}</td>
                        <td style="color:green; font-weight:bold;">Rp ${displayGaji.toLocaleString()}</td>
                        <td>${statusBadge}</td>
                        <td>${actions}</td>
                    </tr>`;
            });
        }
    } catch (err) {
        console.error(err);
    }
}
// Sisanya (approveSatuUser, dll) tetap sama, tidak perlu diubah.

// 2. APPROVE SATU ORANG
window.approveSatuUser = async function(idKaryawan, nominal) {
    const periode = window.getPeriodeIni();
    try {
        const { error } = await window._supabase.from('riwayat_gaji').insert({
            id_karyawan: idKaryawan,
            periode: periode,
            status: 'Approved',
            total_thp: nominal
        });
        if (error) throw error;
        loadGajiData(); 
    } catch (err) { Swal.fire('Gagal', err.message, 'error'); }
}

// 3. BATALKAN APPROVAL
window.batalkanApproval = async function(idHistory) {
    if(!confirm("Batalkan status approved?")) return;
    try {
        const { error } = await window._supabase.from('riwayat_gaji').delete().eq('id', idHistory);
        if (error) throw error;
        loadGajiData();
    } catch (err) { Swal.fire('Gagal', err.message, 'error'); }
}

// 4. EDIT GAJI MANUAL
window.editGajiUser = async function(idKaryawan, nama, currentGaji) {
    const { value: newGaji } = await Swal.fire({
        title: `Edit Gaji: ${nama}`,
        text: 'Masukkan total gaji akhir (THP).',
        input: 'number',
        inputValue: currentGaji,
        showCancelButton: true,
        confirmButtonText: 'Simpan & Approve',
        confirmButtonColor: '#004e89'
    });

    if (newGaji) {
        approveSatuUser(idKaryawan, parseFloat(newGaji));
    }
}

// 5. APPROVE SEMUA
window.approveAllGaji = async function() {
    const periode = window.getPeriodeIni();
    const confirm = await Swal.fire({
        title: 'Approve Semua?',
        text: `Semua status 'Draft' akan diubah menjadi 'Approved'.`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Ya, Proses',
        confirmButtonColor: '#004e89'
    });

    if (!confirm.isConfirmed) return;
    Swal.fire({title: 'Memproses...', didOpen: () => Swal.showLoading()});

    try {
        const { data: karyawan } = await window._supabase.from('karyawan').select('id_karyawan, jabatan(gaji_pokok)');
        const { data: existing } = await window._supabase.from('riwayat_gaji').select('id_karyawan').eq('periode', periode);
        const approvedIds = existing.map(e => e.id_karyawan);
        const pendingKaryawan = karyawan.filter(k => !approvedIds.includes(k.id_karyawan));

        if(pendingKaryawan.length === 0) {
            Swal.fire('Info', 'Semua karyawan sudah diapprove.', 'info');
            return;
        }

        let batchInsert = [];
        pendingKaryawan.forEach(k => {
            let finalTHP = k.jabatan ? k.jabatan.gaji_pokok : 0; 
            batchInsert.push({
                id_karyawan: k.id_karyawan,
                periode: periode,
                status: 'Approved',
                total_thp: finalTHP
            });
        });

        const { error } = await window._supabase.from('riwayat_gaji').insert(batchInsert);
        if (error) throw error;

        Swal.fire('Berhasil', `${batchInsert.length} data berhasil diapprove.`, 'success');
        loadGajiData(); 

    } catch (err) { Swal.fire('Gagal', err.message, 'error'); }
}

// 6. DOWNLOAD EXCEL
window.downloadLaporanGaji = async function() {
    Swal.fire({title: 'Menyiapkan Laporan...', didOpen: () => Swal.showLoading()});

    try {
        const periode = window.getPeriodeIni();
        const { data: listKaryawan } = await window._supabase.from('karyawan').select('id_karyawan, nama_lengkap, jabatan(nama_jabatan, gaji_pokok)');
        const { data: riwayat } = await window._supabase.from('riwayat_gaji').select('id_karyawan, status, total_thp').eq('periode', periode);

        const dataLaporan = listKaryawan.map((k, index) => {
            const history = riwayat ? riwayat.find(r => r.id_karyawan === k.id_karyawan) : null;
            const isApproved = history && history.status === 'Approved';
            const gapok = k.jabatan ? k.jabatan.gaji_pokok : 0;
            const finalGaji = isApproved ? history.total_thp : gapok; 
            const statusText = isApproved ? "APPROVED" : "DRAFT";

            return {
                "No": index + 1,
                "Periode": periode,
                "Nama Karyawan": k.nama_lengkap,
                "Jabatan": k.jabatan?.nama_jabatan || '-',
                "Gaji Pokok": gapok,
                "Total Transfer": finalGaji, 
                "Status": statusText 
            };
        });

        const worksheet = XLSX.utils.json_to_sheet(dataLaporan);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Gaji");
        XLSX.writeFile(workbook, `Laporan_Gaji_${periode}.xlsx`);
        Swal.close();

    } catch (err) {
        console.error(err);
        Swal.fire('Gagal Export', err.message, 'error');
    }
}